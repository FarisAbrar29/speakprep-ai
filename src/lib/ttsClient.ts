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

function speakWithBrowserFallback(
  params: Pick<PlaySpeechParams, 'text' | 'accent' | 'lang' | 'rate' | 'onStart' | 'onEnd'>,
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
      lang === 'id' ? v.lang.toLowerCase().startsWith('id') : v.lang.toLowerCase().startsWith('en')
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
  const controller = new AbortController();
  let audioEl: HTMLAudioElement | null = null;
  let objectUrl: string | null = null;

  const cleanupAudio = () => {
    if (audioEl) {
      audioEl.pause();
      audioEl.src = '';
      audioEl = null;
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
    speakWithBrowserFallback(params, () => stopped);
    return { stop };
  }

  // Gemini Natural TTS with automatic fallback to Browser TTS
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

      if (stopped) return;
      if (!res.ok) {
        throw new Error('Gemini TTS unavailable');
      }

      const blob = await res.blob();
      if (stopped) return;

      objectUrl = URL.createObjectURL(blob);
      audioEl = new Audio(objectUrl);
      audioEl.playbackRate = params.rate ?? 1.0;

      audioEl.onplay = () => {
        if (!stopped) params.onStart?.();
      };
      audioEl.onended = () => {
        cleanupAudio();
        if (!stopped) params.onEnd?.(false);
      };
      audioEl.onerror = () => {
        cleanupAudio();
        if (!stopped) params.onEnd?.(false);
      };

      await audioEl.play();
    } catch {
      cleanupAudio();
      if (!stopped) {
        speakWithBrowserFallback(params, () => stopped);
      }
    }
  })();

  return { stop };
}
