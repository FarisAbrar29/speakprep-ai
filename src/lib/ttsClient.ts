import { getSavedApiKey } from '@/lib/storage';

export type TtsEngine = 'gemini' | 'browser';
export type TtsVoiceName = 'Puck' | 'Kore' | 'Fenrir' | 'Aoede';
export type TtsAccent = 'en-US' | 'en-GB' | 'en-AU';

export interface PlaySpeechParams {
  text: string;
  engine: TtsEngine;
  voiceName?: TtsVoiceName;
  accent?: TtsAccent;
  lang?: 'en' | 'id';
  vibe?: 'sarcastic' | 'chill' | 'savage';
  rate?: number;
  onStart?: () => void;
  onEnd?: (wasStopped?: boolean) => void;
}

const SILENT_WAV_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

let sharedAudioEl: HTMLAudioElement | null = null;
let audioUnlocked = false;
let unlockListenersAttached = false;
let activePlayToken = 0;

function getSharedAudioElement(): HTMLAudioElement {
  if (!sharedAudioEl) {
    sharedAudioEl = new Audio();
    sharedAudioEl.setAttribute('playsinline', 'true');
    sharedAudioEl.preload = 'auto';
  }
  return sharedAudioEl;
}

export function unlockAudioPlayback(): void {
  if (typeof window === 'undefined' || audioUnlocked) return;
  try {
    const el = getSharedAudioElement();
    el.muted = true;
    el.src = SILENT_WAV_URI;
    const playPromise = el.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          el.pause();
          el.currentTime = 0;
          el.muted = false;
          audioUnlocked = true;
        })
        .catch(() => {
          el.muted = false;
        });
    } else {
      el.muted = false;
      audioUnlocked = true;
    }
  } catch {
    // Non-fatal on restricted environments
  }
}

function ensureUnlockListeners(): void {
  if (typeof window === 'undefined' || unlockListenersAttached) return;
  unlockListenersAttached = true;

  const onFirstGesture = () => {
    unlockAudioPlayback();
    window.removeEventListener('pointerdown', onFirstGesture);
    window.removeEventListener('touchstart', onFirstGesture);
    window.removeEventListener('keydown', onFirstGesture);
  };

  window.addEventListener('pointerdown', onFirstGesture, { passive: true });
  window.addEventListener('touchstart', onFirstGesture, { passive: true });
  window.addEventListener('keydown', onFirstGesture, { passive: true });
}

if (typeof window !== 'undefined') {
  ensureUnlockListeners();
}

function speakWithBrowserFallback(
  params: Pick<
    PlaySpeechParams,
    'text' | 'accent' | 'lang' | 'rate' | 'onStart' | 'onEnd'
  >,
  isStopped: () => boolean
) {
  if (
    isStopped() ||
    typeof window === 'undefined' ||
    !('speechSynthesis' in window) ||
    !params.text.trim()
  ) {
    params.onEnd?.();
    return;
  }

  window.speechSynthesis.cancel();
  const voices = window.speechSynthesis.getVoices();
  const lang = params.lang ?? 'en';
  const accent = params.accent ?? 'en-US';
  const targetPrefix = lang === 'id' ? 'id' : accent.toLowerCase();

  const scoreVoice = (v: SpeechSynthesisVoice) => {
    const vLang = v.lang.toLowerCase();
    const vName = v.name.toLowerCase();
    let score = 0;
    if (vLang === targetPrefix || vLang.startsWith(targetPrefix)) score += 100;
    else if (lang === 'en' && vLang.startsWith('en')) score += 40;
    if (vName.includes('natural')) score += 50;
    if (vName.includes('online')) score += 40;
    if (vName.includes('google')) score += 35;
    if (vName.includes('neural')) score += 30;
    return score;
  };

  const matching = voices
    .filter((v) =>
      lang === 'id'
        ? v.lang.toLowerCase().startsWith('id')
        : v.lang.toLowerCase().startsWith('en')
    )
    .sort((a, b) => scoreVoice(b) - scoreVoice(a));

  const utterance = new SpeechSynthesisUtterance(params.text);
  if (matching[0]) utterance.voice = matching[0];
  utterance.lang = lang === 'id' ? 'id-ID' : accent;
  utterance.rate = params.rate ?? 1.0;
  utterance.onstart = () => {
    if (!isStopped()) params.onStart?.();
  };
  utterance.onend = () => {
    if (!isStopped()) params.onEnd?.(false);
  };
  utterance.onerror = () => {
    if (!isStopped()) params.onEnd?.(false);
  };
  window.speechSynthesis.speak(utterance);
}

export function playSpeech(params: PlaySpeechParams): { stop: () => void } {
  let stopped = false;
  const myToken = ++activePlayToken;
  const controller = new AbortController();
  let objectUrl: string | null = null;

  ensureUnlockListeners();
  unlockAudioPlayback();

  const cleanupAudio = () => {
    if (sharedAudioEl && activePlayToken === myToken) {
      sharedAudioEl.onplay = null;
      sharedAudioEl.onended = null;
      sharedAudioEl.onerror = null;
      sharedAudioEl.pause();
      sharedAudioEl.removeAttribute('src');
      sharedAudioEl.load();
    }
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
  };

  const stop = () => {
    if (stopped) return;
    stopped = true;
    controller.abort();
    cleanupAudio();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    params.onEnd?.(true);
  };

  if (!params.text.trim()) {
    params.onEnd?.();
    return { stop };
  }

  if (params.engine === 'browser') {
    speakWithBrowserFallback(params, () => stopped || activePlayToken !== myToken);
    return { stop };
  }

  // Gemini Natural TTS using a shared unlocked audio element for Safari iOS
  void (async () => {
    try {
      params.onStart?.();
      const apiKey = getSavedApiKey();
      const res = await fetch('/api/tts', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { 'x-gemini-api-key': apiKey } : {}),
        },
        body: JSON.stringify({
          text: params.text,
          voiceName: params.voiceName ?? 'Kore',
          accent: params.accent ?? 'en-US',
          lang: params.lang ?? 'en',
          vibe: params.vibe ?? 'chill',
        }),
      });

      if (stopped || activePlayToken !== myToken) return;
      if (!res.ok) {
        throw new Error('Gemini TTS unavailable');
      }

      const blob = await res.blob();
      if (stopped || activePlayToken !== myToken) return;

      objectUrl = URL.createObjectURL(blob);
      const el = getSharedAudioElement();
      el.muted = false;
      el.onplay = () => {
        if (!stopped && activePlayToken === myToken) params.onStart?.();
      };
      el.onended = () => {
        cleanupAudio();
        if (!stopped && activePlayToken === myToken) params.onEnd?.(false);
      };
      el.onerror = () => {
        cleanupAudio();
        if (!stopped && activePlayToken === myToken) params.onEnd?.(false);
      };

      el.src = objectUrl;
      el.playbackRate = params.rate ?? 1.0;

      await el.play();
      audioUnlocked = true;
    } catch {
      cleanupAudio();
      if (stopped || activePlayToken !== myToken) return;
      speakWithBrowserFallback(params, () => stopped || activePlayToken !== myToken);
    }
  })();

  return { stop };
}
