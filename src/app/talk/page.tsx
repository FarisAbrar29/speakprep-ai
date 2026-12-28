'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import {
  ArrowLeft,
  BookmarkPlus,
  BookOpen,
  Check,
  Dices,
  Flame,
  Loader2,
  MessageCircle,
  Mic,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import { MascotAvatar } from '@/components/MascotAvatar';
import { ByokRequiredBanner } from '@/components/ByokRequiredBanner';
import { MicCheckBanner } from '@/components/MicCheckBanner';
import { ThemeToggle } from '@/components/ThemeToggle';
import { TopicWheelModal } from '@/components/TopicWheelModal';
import { OrbState } from '@/components/VoiceOrb';
import {
  buildRecordedAudioBlob,
  createBestAudioRecorder,
} from '@/lib/audioRecorder';
import { getSavedApiKey, saveVocabCard } from '@/lib/storage';
import { playSpeech, TtsAccent, TtsEngine, TtsVoiceName } from '@/lib/ttsClient';
import {
  MascotMood,
  TalkHistoryItem,
  TalkLanguageMode,
  TalkPronunciationNote,
  TalkTurnResponse,
  TalkVibe,
  TalkVocabUpgrade,
} from '@/types/ielts';

const MOOD_META: Record<MascotMood, { label: string; badgeClass: string }> = {
  neutral: {
    label: 'Santai',
    badgeClass: 'border-border bg-muted text-foreground',
  },
  happy: {
    label: 'Senang',
    badgeClass: 'border-accent-strong/40 bg-accent/25 text-foreground',
  },
  sarcastic: {
    label: 'Sarkas',
    badgeClass: 'border-streak/40 bg-streak/15 text-streak',
  },
  annoyed: {
    label: 'Ngambek / Marah',
    badgeClass: 'border-danger/40 bg-danger/15 text-danger',
  },
  shocked: {
    label: 'Kaget',
    badgeClass: 'border-skill-reading/40 bg-skill-reading/15 text-skill-reading',
  },
};

const VOICE_OPTIONS: { value: TtsVoiceName; label: string }[] = [
  { value: 'Puck', label: 'Puck (Cowok Playful)' },
  { value: 'Kore', label: 'Kore (Cewek Natural)' },
  { value: 'Fenrir', label: 'Fenrir (Cowok Chill)' },
  { value: 'Aoede', label: 'Aoede (Cewek Ramah)' },
];

const VIBE_OPTIONS: { value: TalkVibe; label: string }[] = [
  { value: 'sarcastic', label: 'Santai & Agak Sarkas' },
  { value: 'chill', label: 'Teman Akrab' },
  { value: 'savage', label: 'Full Savage Roast' },
];

const SCENARIO_CHIPS = [
  'Bebas / Free Talk',
  'Ngopi & Curhat',
  'Debat Receh',
  'Kerja & Karir',
  'Travel & Lifestyle',
];

const STARTER_ICEBREAKER =
  "Hey! Don't just stare at the screen—hit the mic and tell me what's going on today. I promise I'll only roast your English a little bit.";

export default function TalkPage() {
  const feedRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const ttsHandleRef = useRef<{ stop: () => void } | null>(null);
  const pokeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [vibe, setVibe] = useState<TalkVibe>('sarcastic');
  const [languageMode, setLanguageMode] = useState<TalkLanguageMode>('auto');
  const [scenario, setScenario] = useState<string>('Bebas / Free Talk');
  const [isWheelOpen, setIsWheelOpen] = useState(false);

  const [voiceEngine, setVoiceEngine] = useState<TtsEngine>('gemini');
  const [geminiVoice, setGeminiVoice] = useState<TtsVoiceName>('Puck');
  const [accent, setAccent] = useState<TtsAccent>('en-US');
  const [speechRate, setSpeechRate] = useState<number>(1.0);
  const [autoSpeak, setAutoSpeak] = useState<boolean>(true);

  const [orbState, setOrbState] = useState<OrbState>('idle');
  const [mascotMood, setMascotMood] = useState<MascotMood>('neutral');
  const [pokeBubble, setPokeBubble] = useState<string | null>(null);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [history, setHistory] = useState<TalkHistoryItem[]>([]);
  const [textInput, setTextInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedDeckKeys, setSavedDeckKeys] = useState<Record<string, boolean>>({});

  const handleSaveToDeck = (params: {
    key: string;
    kind: 'vocab' | 'pronunciation';
    term: string;
    original?: string;
    phonetic?: string;
    noteId: string;
  }) => {
    saveVocabCard({
      kind: params.kind,
      term: params.term,
      original: params.original,
      phonetic: params.phonetic,
      noteId: params.noteId,
      source: 'talk',
    });
    setSavedDeckKeys((prev) => ({ ...prev, [params.key]: true }));
  };

  const stopAllAudio = useCallback(() => {
    if (ttsHandleRef.current) {
      ttsHandleRef.current.stop();
      ttsHandleRef.current = null;
    }
  }, []);

  const speakText = useCallback(
    (textToSpeak: string, lang: 'en' | 'id' = 'en') => {
      if (!textToSpeak.trim()) return;
      stopAllAudio();
      ttsHandleRef.current = playSpeech({
        text: textToSpeak,
        engine: voiceEngine,
        voiceName: geminiVoice,
        accent,
        lang,
        vibe,
        rate: speechRate,
        onStart: () => setOrbState('speaking'),
        onEnd: () => setOrbState((prev) => (prev === 'speaking' ? 'idle' : prev)),
      });
    },
    [accent, geminiVoice, speechRate, stopAllAudio, vibe, voiceEngine]
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (pokeTimerRef.current) clearTimeout(pokeTimerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      stopAllAudio();
    };
  }, [stopAllAudio]);

  const handlePokeMascot = () => {
    setMascotMood('annoyed');
    setPokeBubble('Heh! Jangan colek-colek dong, ngomong pake bahasa Inggris sana!');
    if (pokeTimerRef.current) clearTimeout(pokeTimerRef.current);
    pokeTimerRef.current = setTimeout(() => {
      setPokeBubble(null);
    }, 3000);
  };

  useEffect(() => {
    if (history.length === 0) return;
    const ctx = gsap.context(() => {
      gsap.from('.talk-turn-latest', {
        y: 14,
        opacity: 0,
        duration: 0.4,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });
    }, feedRef);
    return () => ctx.revert();
  }, [history.length]);

  const sendTurn = useCallback(
    async (payload: { audio?: Blob; text?: string }) => {
      setLoading(true);
      setOrbState('analyzing');
      setError(null);

      try {
        const apiKey = getSavedApiKey();
        const formData = new FormData();
        formData.append('vibe', vibe);
        formData.append('languageMode', languageMode);
        formData.append('scenario', scenario);
        formData.append(
          'history',
          JSON.stringify(history.map((h) => ({ role: h.role, text: h.text })))
        );

        if (payload.audio) {
          formData.append('audio', payload.audio, 'talk.webm');
        }
        if (payload.text) {
          formData.append('userText', payload.text);
        }

        const res = await fetch('/api/talk', {
          method: 'POST',
          headers: {
            ...(apiKey ? { 'x-gemini-api-key': apiKey } : {}),
          },
          body: formData,
        });

        const data = (await res.json()) as TalkTurnResponse & { error?: string };
        if (!res.ok || !data.aiReply) {
          throw new Error(data.error ?? 'Gagal memproses obrolan.');
        }

        setHistory((prev) => [
          ...prev,
          { role: 'user', text: data.userTranscript || payload.text || '(Suara)' },
          {
            role: 'ai',
            text: data.aiReply,
            replyLang: data.replyLang,
            mood: data.mood ?? 'neutral',
            roastNoteId: data.roastNoteId,
            pronunciationRating: data.pronunciationRating,
            pronunciationNotes: data.pronunciationNotes ?? [],
            vocabUpgrades: data.vocabUpgrades ?? [],
          },
        ]);
        setMascotMood(data.mood ?? 'neutral');
        setPokeBubble(null);
        setOrbState('idle');

        if (autoSpeak) {
          speakText(data.aiReply, data.replyLang);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Terjadi kesalahan.');
        setOrbState('idle');
      } finally {
        setLoading(false);
      }
    },
    [autoSpeak, history, languageMode, scenario, speakText, vibe]
  );

  const startRecording = async () => {
    setError(null);
    stopAllAudio();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const { recorder, mimeType: selectedMime } = createBestAudioRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = buildRecordedAudioBlob(
          chunksRef.current,
          recorder.mimeType,
          selectedMime
        );
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        if (blob.size > 0) {
          void sendTurn({ audio: blob });
        } else {
          setOrbState('idle');
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setOrbState('recording');
      setRecordSeconds(0);

      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setError('Izin mikrofon ditolak atau mikrofon tidak ditemukan di perangkat Anda.');
    }
  };

  const stopAndSendRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleSendText = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = textInput.trim();
    if (!trimmed || loading || orbState === 'recording') return;
    setTextInput('');
    void sendTurn({ text: trimmed });
  };

  const handleReset = () => {
    stopAllAudio();
    if (pokeTimerRef.current) clearTimeout(pokeTimerRef.current);
    setHistory([]);
    setError(null);
    setOrbState('idle');
    setMascotMood('neutral');
    setPokeBubble(null);
    setRecordSeconds(0);
  };

  const formatTime = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const allPronunciationNotes = useMemo(() => {
    const items: TalkPronunciationNote[] = [];
    for (const item of history) {
      if (item.role === 'ai' && item.pronunciationNotes?.length) {
        items.push(...item.pronunciationNotes);
      }
    }
    return items;
  }, [history]);

  const allVocabUpgrades = useMemo(() => {
    const items: TalkVocabUpgrade[] = [];
    for (const item of history) {
      if (item.role === 'ai' && item.vocabUpgrades?.length) {
        items.push(...item.vocabUpgrades);
      }
    }
    return items;
  }, [history]);

  const ratingBadgeClass = (rating?: TalkTurnResponse['pronunciationRating']) => {
    if (rating === 'Mantap') return 'bg-accent/25 text-foreground border-accent-strong/40';
    if (rating === 'Perlu Poles') return 'bg-danger/15 text-danger border-danger/35';
    return 'bg-streak/15 text-streak border-streak/35';
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
              Dashboard
            </Link>
            <span className="hidden h-4 w-px bg-border sm:inline-block" />
            <span className="sticker">
              <Flame className="h-3 w-3" />
              1v1 AI Talk • Vocab &amp; Pronunciation
            </span>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={handleReset}
              disabled={orbState === 'recording' || loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Obrolan
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <ByokRequiredBanner featureLabel="1v1 AI Talk" />
        <MicCheckBanner />
        {/* Controls Bar */}
        <section className="paper space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground">Vibe Partner:</span>
              {VIBE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setVibe(opt.value)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                    vibe === opt.value
                      ? 'border-foreground bg-accent text-accent-foreground'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-foreground">
              <label className="flex items-center gap-1.5">
                <span className="text-muted-foreground">Suara:</span>
                <select
                  value={voiceEngine}
                  onChange={(e) => setVoiceEngine(e.target.value as TtsEngine)}
                  className="rounded-lg border border-input bg-background px-2 py-1 text-xs font-semibold text-foreground focus:outline-none"
                >
                  <option value="gemini">Gemini Natural (Manusia)</option>
                  <option value="browser">Browser TTS (0 Token)</option>
                </select>
              </label>

              {voiceEngine === 'gemini' && (
                <label className="flex items-center gap-1.5">
                  <span className="text-muted-foreground">Karakter:</span>
                  <select
                    value={geminiVoice}
                    onChange={(e) => setGeminiVoice(e.target.value as TtsVoiceName)}
                    className="rounded-lg border border-input bg-background px-2 py-1 text-xs font-semibold text-foreground focus:outline-none"
                  >
                    {VOICE_OPTIONS.map((vo) => (
                      <option key={vo.value} value={vo.value}>
                        {vo.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="flex items-center gap-1.5">
                <span className="text-muted-foreground">Bahasa:</span>
                <select
                  value={languageMode}
                  onChange={(e) => setLanguageMode(e.target.value as TalkLanguageMode)}
                  className="rounded-lg border border-input bg-background px-2 py-1 text-xs font-semibold text-foreground focus:outline-none"
                >
                  <option value="auto">Fleksibel (EN/ID)</option>
                  <option value="en">Full English</option>
                  <option value="id">Santai Bahasa ID</option>
                </select>
              </label>

              <label className="flex items-center gap-1.5">
                <span className="text-muted-foreground">Aksen:</span>
                <select
                  value={accent}
                  onChange={(e) => setAccent(e.target.value as TtsAccent)}
                  className="rounded-lg border border-input bg-background px-2 py-1 text-xs font-semibold text-foreground focus:outline-none"
                >
                  <option value="en-US">American (US)</option>
                  <option value="en-GB">British (UK)</option>
                  <option value="en-AU">Australian (AU)</option>
                </select>
              </label>

              <label className="flex items-center gap-1.5">
                <span className="text-muted-foreground">Speed:</span>
                <select
                  value={speechRate}
                  onChange={(e) => setSpeechRate(Number(e.target.value))}
                  className="rounded-lg border border-input bg-background px-2 py-1 text-xs font-semibold text-foreground focus:outline-none"
                >
                  <option value={0.9}>0.9x</option>
                  <option value={1.0}>1.0x</option>
                  <option value={1.12}>1.12x</option>
                </select>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium">
                <input
                  type="checkbox"
                  checked={autoSpeak}
                  onChange={(e) => setAutoSpeak(e.target.checked)}
                  className="accent-accent-strong"
                />
                <span>Auto-suara AI</span>
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs font-semibold text-muted-foreground">Topik Obrolan:</span>
            {SCENARIO_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setScenario(chip)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                  scenario === chip
                    ? 'border-accent-strong bg-accent/25 text-foreground'
                    : 'border-border bg-background text-muted-foreground hover:text-foreground'
                }`}
              >
                {chip}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setIsWheelOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted px-2.5 py-1 text-[11px] font-bold text-streak hover:brightness-95"
            >
              <Dices className="h-3.5 w-3.5" />
              Putar Roda Topik
            </button>
          </div>
        </section>

        {error && (
          <div className="rounded-xl border border-danger/50 bg-danger/10 p-3.5 text-xs font-medium text-danger">
            {error}
          </div>
        )}

        {/* Main 1v1 Stage + Conversation Feed */}
        <section className="grid gap-6 lg:grid-cols-12">
          {/* Left: 1v1 Call Stage */}
          <div className="paper paper-ink h-fit space-y-5 p-6 text-center lg:sticky lg:top-20 lg:col-span-5 flex flex-col items-center justify-between">
            <div className="space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-streak">
                1v1 Live Partner • {scenario}
              </span>
              <h1 className="display-sm text-foreground">
                Ngobrol Santai &amp; Kena Koreksi Langsung
              </h1>
            </div>

            <div className="relative flex flex-col items-center">
              {pokeBubble && (
                <div className="mb-1 max-w-xs rounded-xl border border-danger/40 bg-danger/15 px-3 py-1.5 text-xs font-semibold text-danger">
                  {pokeBubble}
                </div>
              )}
              <MascotAvatar mood={mascotMood} orbState={orbState} onPoke={handlePokeMascot} />
              <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${MOOD_META[mascotMood].badgeClass}`}
                >
                  Ekspresi: {MOOD_META[mascotMood].label}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  Klik karakter untuk isengin
                </span>
              </div>
            </div>

            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground tabular-nums">
              {orbState === 'idle' && 'Tekan Mic & Mulai Ngobrol'}
              {orbState === 'speaking' && 'Partner AI Sedang Berbicara...'}
              {orbState === 'recording' && `Sedang Bicara • ${formatTime(recordSeconds)}`}
              {orbState === 'analyzing' && 'Menyimak & Menyiapkan Roast + Koreksi...'}
            </p>

            <div className="w-full space-y-3">
              {orbState !== 'recording' ? (
                <button
                  type="button"
                  onClick={startRecording}
                  disabled={loading}
                  className="stamp-btn inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Memproses...
                    </>
                  ) : (
                    <>
                      <Mic className="h-4 w-4" />
                      Mulai Ngobrol (Mic)
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopAndSendRecording}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-foreground bg-danger px-5 py-3 text-sm font-bold text-white shadow-[3px_3px_0_0_var(--ink-shadow)]"
                >
                  <Square className="h-4 w-4 fill-current" />
                  Stop &amp; Kirim
                </button>
              )}

              <form onSubmit={handleSendText} className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  disabled={loading || orbState === 'recording'}
                  placeholder="Lagi di tempat sepi? Ketik di sini..."
                  className="flex-1 rounded-xl border border-input bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!textInput.trim() || loading || orbState === 'recording'}
                  aria-label="Kirim teks"
                  className="inline-flex items-center justify-center rounded-xl border border-border bg-muted p-2 text-foreground hover:brightness-95 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>

          {/* Right: Live Conversation & Roast Feed */}
          <div ref={feedRef} className="space-y-4 lg:col-span-7">
            {history.length === 0 ? (
              <div className="paper paper-ink space-y-3 p-5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-streak">
                    <MessageCircle className="h-4 w-4" />
                    Partner AI siap ngobrol
                  </span>
                  <button
                    type="button"
                    onClick={() => speakText(STARTER_ICEBREAKER)}
                    className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted px-2.5 py-1 text-[11px] font-semibold text-foreground hover:brightness-95"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-skill-reading" />
                    Dengar Sapaan
                  </button>
                </div>
                <p className="prose-reading text-sm font-medium text-foreground">
                  “{STARTER_ICEBREAKER}”
                </p>
                <p className="text-xs text-muted-foreground">
                  Anda bebas bicara pakai <strong>English, Bahasa Indonesia, atau campur</strong>! Di mode <strong>Fleksibel (EN/ID)</strong>, AI otomatis menyesuaikan bahasa balasan sambil tetap mengoreksi <strong>pronunciation</strong> dan meng-upgrade <strong>vocabulary</strong> Anda dengan gaya santai &amp; agak sarkas.
                </p>
              </div>
            ) : (
              history.map((item, idx) => {
                const isLatestAi = idx === history.length - 1 && item.role === 'ai';
                if (item.role === 'user') {
                  return (
                    <div key={idx} className="flex justify-end">
                      <div className="max-w-[85%] rounded-2xl border border-foreground/75 bg-accent px-4 py-2.5 text-xs font-semibold leading-relaxed text-accent-foreground shadow-[2px_2px_0_0_var(--ink-shadow)]">
                        <span className="mb-0.5 block text-[10px] font-bold uppercase tracking-wider opacity-70">
                          Anda
                        </span>
                        {item.text}
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={idx}
                    className={`paper space-y-3 p-4 ${isLatestAi ? 'talk-turn-latest' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-skill-reading">
                            Partner AI
                          </span>
                          <span className="rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-bold uppercase text-foreground">
                            {item.replyLang === 'id' ? 'ID' : 'EN'}
                          </span>
                          {item.mood && (
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${MOOD_META[item.mood].badgeClass}`}
                            >
                              {MOOD_META[item.mood].label}
                            </span>
                          )}
                        </div>
                        <p className="text-sm leading-relaxed text-foreground">{item.text}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => speakText(item.text, item.replyLang ?? 'en')}
                        aria-label="Putar ulang suara AI"
                        className="shrink-0 rounded-lg border border-border bg-background p-2 text-skill-reading hover:bg-muted"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    </div>

                    {item.roastNoteId && (
                      <div className="rounded-xl border border-streak/30 bg-streak/10 px-3.5 py-2.5 text-xs text-foreground">
                        <span className="font-bold text-streak">Komentar Sarkas: </span>
                        {item.roastNoteId}
                      </div>
                    )}

                    <div className="grid gap-3 pt-1 sm:grid-cols-2">
                      <div className="space-y-2 rounded-xl border border-border bg-muted/50 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wide text-foreground">
                            Pronunciation
                          </span>
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${ratingBadgeClass(
                              item.pronunciationRating
                            )}`}
                          >
                            {item.pronunciationRating ?? 'Lumayan'}
                          </span>
                        </div>
                        <div className="space-y-2">
                          {item.pronunciationNotes?.map((p, pIdx) => {
                            const saveKey = `p-${idx}-${pIdx}`;
                            const isSaved = Boolean(savedDeckKeys[saveKey]);
                            return (
                              <div key={pIdx} className="space-y-0.5 text-xs">
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-bold text-foreground">{p.word}</span>
                                    <span className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-skill-reading">
                                      /{p.howToSay}/
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSaveToDeck({
                                        key: saveKey,
                                        kind: 'pronunciation',
                                        term: p.word,
                                        phonetic: p.howToSay,
                                        noteId: p.issueId,
                                      })
                                    }
                                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold text-skill-reading hover:bg-background"
                                  >
                                    {isSaved ? (
                                      <>
                                        <Check className="h-3 w-3 text-accent-strong" />
                                        Tersimpan
                                      </>
                                    ) : (
                                      <>
                                        <BookmarkPlus className="h-3 w-3" />
                                        Simpan
                                      </>
                                    )}
                                  </button>
                                </div>
                                <p className="text-[11px] leading-relaxed text-muted-foreground">
                                  {p.issueId}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-2 rounded-xl border border-border bg-muted/50 p-3">
                        <div className="flex items-center gap-1.5">
                          <Sparkles className="h-3.5 w-3.5 text-accent-strong" />
                          <span className="text-[11px] font-bold uppercase tracking-wide text-foreground">
                            Upgrade Vocabulary
                          </span>
                        </div>
                        <div className="space-y-2">
                          {item.vocabUpgrades?.map((v, vIdx) => {
                            const saveKey = `v-${idx}-${vIdx}`;
                            const isSaved = Boolean(savedDeckKeys[saveKey]);
                            return (
                              <div key={vIdx} className="space-y-0.5 text-xs">
                                <div className="flex items-start justify-between gap-2">
                                  <p className="text-[11px]">
                                    <span className="text-danger line-through">{v.said}</span>{' '}
                                    <span className="text-muted-foreground">→</span>{' '}
                                    <span className="font-bold text-accent-strong">{v.better}</span>
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSaveToDeck({
                                        key: saveKey,
                                        kind: 'vocab',
                                        term: v.better,
                                        original: v.said,
                                        noteId: v.commentId,
                                      })
                                    }
                                    className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold text-accent-strong hover:bg-background"
                                  >
                                    {isSaved ? (
                                      <>
                                        <Check className="h-3 w-3" />
                                        Tersimpan
                                      </>
                                    ) : (
                                      <>
                                        <BookmarkPlus className="h-3 w-3" />
                                        Simpan
                                      </>
                                    )}
                                  </button>
                                </div>
                                <p className="text-[11px] leading-relaxed text-muted-foreground">
                                  {v.commentId}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Session Cheat Sheet */}
        {(allVocabUpgrades.length > 0 || allPronunciationNotes.length > 0) && (
          <section className="paper space-y-4 p-5">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-accent-strong" />
              <h2 className="text-sm font-bold text-foreground">
                Catatan Vocab &amp; Pronounce Sesi Ini
              </h2>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  Kumpulan Upgrade Vocabulary ({allVocabUpgrades.length})
                </h3>
                <div className="space-y-2">
                  {allVocabUpgrades.map((v, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-border bg-muted/50 px-3 py-2 text-xs"
                    >
                      <span className="text-danger line-through">{v.said}</span>{' '}
                      <span className="text-muted-foreground">→</span>{' '}
                      <span className="font-bold text-accent-strong">{v.better}</span>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{v.commentId}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  Catatan Pronunciation ({allPronunciationNotes.length})
                </h3>
                <div className="space-y-2">
                  {allPronunciationNotes.map((p, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-border bg-muted/50 px-3 py-2 text-xs"
                    >
                      <span className="font-bold text-foreground">{p.word}</span>{' '}
                      <span className="font-mono text-[11px] text-skill-reading">
                        /{p.howToSay}/
                      </span>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{p.issueId}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      <TopicWheelModal
        isOpen={isWheelOpen}
        onClose={() => setIsWheelOpen(false)}
        onSelectTopic={(topic) => setScenario(topic)}
      />
    </div>
  );
}
