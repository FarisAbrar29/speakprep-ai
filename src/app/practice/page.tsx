'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import gsap from 'gsap';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Dices,
  Loader2,
  MessageSquarePlus,
  Mic,
  RefreshCw,
  Send,
  Square,
  Volume2,
} from 'lucide-react';
import { ByokRequiredBanner } from '@/components/ByokRequiredBanner';
import { MicCheckBanner } from '@/components/MicCheckBanner';
import { ThemeToggle } from '@/components/ThemeToggle';
import { TopicWheelModal } from '@/components/TopicWheelModal';
import { OrbState, VoiceOrb } from '@/components/VoiceOrb';
import {
  buildRecordedAudioBlob,
  createBestAudioRecorder,
} from '@/lib/audioRecorder';
import { saveAudioBlob } from '@/lib/audioStorage';
import { getLocalDateKey, getSavedApiKey, saveSession } from '@/lib/storage';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { uploadSpeakingAudioToCloud } from '@/lib/supabase/audioSync';
import { playSpeech, TtsAccent, TtsEngine, TtsVoiceName } from '@/lib/ttsClient';
import { confirmLeaveIfActive, useSessionGuard } from '@/lib/useSessionGuard';
import { CoachPersona, PracticeMode, SpeakingEvaluation, SpeakingQuestion } from '@/types/ielts';

interface ConversationTurn {
  question: string;
  userTranscript: string;
  examinerReaction: string;
}

interface CompletedPartClip {
  question: SpeakingQuestion;
  blob: Blob;
  duration: number;
}

const VOICE_OPTIONS: { value: TtsVoiceName; label: string }[] = [
  { value: 'Kore', label: 'Kore (Examiner Cewek)' },
  { value: 'Fenrir', label: 'Fenrir (Examiner Cowok)' },
  { value: 'Aoede', label: 'Aoede (Ramah)' },
  { value: 'Puck', label: 'Puck (Playful)' },
];

function PracticeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const modeParam = (searchParams.get('mode') as PracticeMode | null) ?? 'part2';

  const cardRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const ttsHandleRef = useRef<{ stop: () => void } | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const [mode, setMode] = useState<PracticeMode>(modeParam);
  const [customTopic, setCustomTopic] = useState('');
  const customTopicRef = useRef(customTopic);
  useEffect(() => {
    customTopicRef.current = customTopic;
  }, [customTopic]);
  const [isWheelOpen, setIsWheelOpen] = useState(false);
  const [questions, setQuestions] = useState<SpeakingQuestion[]>([]);
  const [loadingQuestion, setLoadingQuestion] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [currentPartIndex, setCurrentPartIndex] = useState(0);
  const [completedParts, setCompletedParts] = useState<CompletedPartClip[]>([]);

  const [voiceEngine, setVoiceEngine] = useState<TtsEngine>('gemini');
  const [geminiVoice, setGeminiVoice] = useState<TtsVoiceName>('Kore');
  const [accent, setAccent] = useState<TtsAccent>('en-GB');
  const [speechRate, setSpeechRate] = useState<number>(0.96);
  const [autoSpeak, setAutoSpeak] = useState<boolean>(true);
  const [persona, setPersona] = useState<CoachPersona>('buddy');

  const [turns, setTurns] = useState<ConversationTurn[]>([]);
  const [activeFollowUp, setActiveFollowUp] = useState<string | null>(null);
  const [loadingFollowUp, setLoadingFollowUp] = useState(false);

  const [orbState, setOrbState] = useState<OrbState>('idle');
  const [micLevel, setMicLevel] = useState<number>(0);
  const [eqBars, setEqBars] = useState<number[]>(Array.from({ length: 12 }, () => 0.1));

  const [prepSeconds, setPrepSeconds] = useState<number | null>(null);
  const [notes, setNotes] = useState('');
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [totalDuration, setTotalDuration] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [evaluating, setEvaluating] = useState(false);

  const stopSpeech = useCallback(() => {
    if (ttsHandleRef.current) {
      ttsHandleRef.current.stop();
      ttsHandleRef.current = null;
    }
  }, []);

  const stopMicAnalyser = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    setMicLevel(0);
    setEqBars(Array.from({ length: 12 }, () => 0.1));
  }, []);

  const speakText = useCallback(
    (textToSpeak: string) => {
      if (!textToSpeak.trim()) return;
      stopSpeech();
      const mappedVibe =
        persona === 'strict' ? 'chill' : persona === 'coach' ? 'chill' : 'sarcastic';
      ttsHandleRef.current = playSpeech({
        text: textToSpeak,
        engine: voiceEngine,
        voiceName: geminiVoice,
        accent,
        lang: 'en',
        vibe: mappedVibe,
        rate: speechRate,
        onStart: () => setOrbState('speaking'),
        onEnd: () => setOrbState((prev) => (prev === 'speaking' ? 'idle' : prev)),
      });
    },
    [accent, geminiVoice, persona, speechRate, stopSpeech, voiceEngine]
  );

  const fetchQuestions = useCallback(
    async (targetMode: PracticeMode, topicOverride?: string) => {
      stopSpeech();
      setLoadingQuestion(true);
      setError(null);
      setAudioBlob(null);
      setAudioUrl(null);
      setRecordSeconds(0);
      setTotalDuration(0);
      setPrepSeconds(null);
      setTurns([]);
      setActiveFollowUp(null);
      setCurrentPartIndex(0);
      setCompletedParts([]);

      try {
        const apiKey = getSavedApiKey();
        const res = await fetch('/api/question', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(apiKey ? { 'x-gemini-api-key': apiKey } : {}),
          },
          body: JSON.stringify({
            mode: targetMode,
            topic:
              topicOverride !== undefined ? topicOverride : customTopicRef.current,
          }),
        });

        const data = (await res.json()) as {
          questions?: SpeakingQuestion[];
          error?: string;
        };

        if (!res.ok || !data.questions) {
          throw new Error(data.error ?? 'Gagal mengambil soal.');
        }

        setQuestions(data.questions);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Terjadi kesalahan.');
      } finally {
        setLoadingQuestion(false);
      }
    },
    [stopSpeech]
  );

  useEffect(() => {
    const startId = setTimeout(() => {
      void fetchQuestions(mode);
    }, 0);
    return () => {
      clearTimeout(startId);
      if (timerRef.current) clearInterval(timerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      stopSpeech();
      stopMicAnalyser();
    };
  }, [mode, fetchQuestions, stopMicAnalyser, stopSpeech]);

  useEffect(() => {
    if (questions.length === 0) return;
    const ctx = gsap.context(() => {
      gsap.from('.question-card', {
        y: 16,
        opacity: 0,
        duration: 0.45,
        stagger: 0.08,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });
    }, cardRef);
    return () => ctx.revert();
  }, [questions, currentPartIndex]);

  useEffect(() => {
    if (prepSeconds === null || prepSeconds <= 0) return;
    const id = setTimeout(() => {
      setPrepSeconds((s) => (s !== null && s > 1 ? s - 1 : null));
    }, 1000);
    return () => clearTimeout(id);
  }, [prepSeconds]);

  const isGuidedFull = mode === 'full' && questions.length > 1;
  const visibleQuestions = useMemo(() => {
    if (isGuidedFull) {
      const current = questions[currentPartIndex];
      return current ? [current] : [];
    }
    return questions;
  }, [currentPartIndex, isGuidedFull, questions]);

  const activeQuestion = visibleQuestions[0] ?? null;
  const hasNextFullPart = isGuidedFull && currentPartIndex < questions.length - 1;

  const formatQuestionSpeech = (q: SpeakingQuestion) => {
    const extra = q.followUpQuestions?.length ? ` ${q.followUpQuestions.join(' ')}` : '';
    return `Part ${q.part}. ${q.prompt}${extra}`;
  };

  const speakPrompt = () => {
    if (activeFollowUp) {
      speakText(activeFollowUp);
      return;
    }
    if (visibleQuestions.length === 0) return;
    const text = visibleQuestions.map(formatQuestionSpeech).join(' ');
    speakText(text);
  };

  const startRecording = async () => {
    setError(null);
    setPrepSeconds(null);
    stopSpeech();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const { recorder, mimeType: selectedMime } = createBestAudioRecorder(stream);
      chunksRef.current = [];

      try {
        const AudioContextCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const audioCtx = new AudioContextCtor();
        if (audioCtx.state === 'suspended') {
          void audioCtx.resume();
        }
        audioCtxRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.75;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const sampleLoop = () => {
          analyser.getByteFrequencyData(dataArray);
          let sum = 0;
          const bars: number[] = [];
          for (let i = 0; i < 12; i++) {
            const val = (dataArray[i] ?? 0) / 255;
            bars.push(Math.max(0.08, Math.min(1, val)));
            sum += val;
          }
          setEqBars(bars);
          setMicLevel(Math.min(1, (sum / 12) * 1.4));
          rafRef.current = requestAnimationFrame(sampleLoop);
        };
        rafRef.current = requestAnimationFrame(sampleLoop);
      } catch {
        // Non-fatal
      }

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = buildRecordedAudioBlob(
          chunksRef.current,
          recorder.mimeType,
          selectedMime
        );
        setAudioBlob(blob);
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        stopMicAnalyser();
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

  const stopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setTotalDuration((prev) => prev + Math.max(1, recordSeconds));
    setOrbState('idle');
    stopMicAnalyser();
  };

  const handleSaveAndNextPart = () => {
    if (!audioBlob || !activeQuestion || !hasNextFullPart) return;
    stopSpeech();

    const nextIndex = currentPartIndex + 1;
    setCompletedParts((prev) => [
      ...prev,
      {
        question: activeQuestion,
        blob: audioBlob,
        duration: Math.max(1, recordSeconds),
      },
    ]);
    setAudioBlob(null);
    setAudioUrl(null);
    setRecordSeconds(0);
    setPrepSeconds(null);
    setActiveFollowUp(null);
    setCurrentPartIndex(nextIndex);

    const nextQ = questions[nextIndex];
    if (nextQ && autoSpeak) {
      speakText(formatQuestionSpeech(nextQ));
    }
  };

  const handleRequestFollowUp = async () => {
    if (!audioBlob || visibleQuestions.length === 0) return;
    setLoadingFollowUp(true);
    setOrbState('analyzing');
    setError(null);

    try {
      const apiKey = getSavedApiKey();
      const currentQ = activeFollowUp ?? visibleQuestions[0]?.prompt ?? 'Tell me more.';
      const formData = new FormData();
      formData.append('audio', audioBlob, 'turn.webm');
      formData.append('currentQuestion', currentQ);
      formData.append('topic', visibleQuestions[0]?.topic ?? 'IELTS Speaking');
      formData.append('mode', mode);
      formData.append('persona', persona);

      const res = await fetch('/api/followup', {
        method: 'POST',
        headers: {
          ...(apiKey ? { 'x-gemini-api-key': apiKey } : {}),
        },
        body: formData,
      });

      const data = (await res.json()) as {
        userTranscript?: string;
        examinerReaction?: string;
        nextQuestion?: string;
        error?: string;
      };

      if (!res.ok || !data.nextQuestion) {
        throw new Error(data.error ?? 'Gagal membuat pertanyaan follow-up.');
      }

      setTurns((prev) => [
        ...prev,
        {
          question: currentQ,
          userTranscript: data.userTranscript ?? '',
          examinerReaction: data.examinerReaction ?? '',
        },
      ]);
      setActiveFollowUp(data.nextQuestion);
      setAudioBlob(null);
      setAudioUrl(null);
      setRecordSeconds(0);
      setOrbState('idle');

      if (autoSpeak) {
        speakText(`${data.examinerReaction ?? ''} ${data.nextQuestion}`.trim());
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghubungi Gemini AI.');
      setOrbState('idle');
    } finally {
      setLoadingFollowUp(false);
    }
  };

  const handleEvaluate = async () => {
    if (!audioBlob || questions.length === 0) return;
    stopSpeech();
    setEvaluating(true);
    setOrbState('analyzing');
    setError(null);

    try {
      const apiKey = getSavedApiKey();
      const formData = new FormData();
      formData.append('mode', mode);
      formData.append('persona', persona);
      formData.append('questions', JSON.stringify(questions));

      const allClips: { label: string; blob: Blob; duration: number }[] = [
        ...completedParts.map((cp) => ({
          label: `Part ${cp.question.part}`,
          blob: cp.blob,
          duration: cp.duration,
        })),
        {
          label: `Part ${activeQuestion?.part ?? currentPartIndex + 1}`,
          blob: audioBlob,
          duration: Math.max(1, recordSeconds),
        },
      ];

      allClips.forEach((clip, idx) => {
        formData.append('audios', clip.blob, `part-${idx + 1}.webm`);
      });
      formData.append('audioLabels', JSON.stringify(allClips.map((c) => c.label)));

      if (turns.length > 0) {
        const priorContext = turns
          .map(
            (t, idx) =>
              `Turn ${idx + 1} - Examiner: "${t.question}" | Candidate: "${t.userTranscript}"`
          )
          .join('\n');
        formData.append('priorContext', priorContext);
      }

      const res = await fetch('/api/evaluate', {
        method: 'POST',
        headers: {
          ...(apiKey ? { 'x-gemini-api-key': apiKey } : {}),
        },
        body: formData,
      });

      const data = (await res.json()) as {
        evaluation?: SpeakingEvaluation;
        error?: string;
      };

      if (!res.ok || !data.evaluation) {
        throw new Error(data.error ?? 'Gagal mengevaluasi rekaman.');
      }

      const id = crypto.randomUUID();
      const longestClip = [...allClips].sort((a, b) => b.blob.size - a.blob.size)[0];
      const blobToStore = longestClip?.blob ?? audioBlob;
      await saveAudioBlob(id, blobToStore);

      let cloudAudioPath: string | undefined;
      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        const { data: userData } = await supabase.auth.getUser();
        if (userData.user) {
          const uploadedPath = await uploadSpeakingAudioToCloud(
            supabase,
            userData.user.id,
            id,
            blobToStore
          );
          if (uploadedPath) cloudAudioPath = uploadedPath;
        }
      }

      const finalDuration = allClips.reduce((sum, c) => sum + c.duration, 0);

      saveSession({
        id,
        createdAt: new Date().toISOString(),
        dateKey: getLocalDateKey(),
        mode,
        persona,
        topic: questions[0]?.topic ?? 'IELTS Speaking',
        durationSeconds: Math.max(1, totalDuration || finalDuration),
        questions,
        evaluation: data.evaluation,
        ...(cloudAudioPath ? { cloudAudioPath } : {}),
      });

      router.push(`/result/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghubungi Gemini AI.');
      setOrbState('idle');
      setEvaluating(false);
    }
  };

  const formatTime = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const hasUnsavedSession =
    orbState === 'recording' ||
    Boolean(audioBlob) ||
    completedParts.length > 0 ||
    evaluating;
  useSessionGuard(hasUnsavedSession);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-card">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link
            href="/"
            onClick={(e) => {
              if (!confirmLeaveIfActive(hasUnsavedSession)) {
                e.preventDefault();
                return;
              }
              stopSpeech();
            }}
            className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Dashboard
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            {(['part1', 'part2', 'part3', 'full'] as PracticeMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                disabled={orbState === 'recording' || evaluating || loadingFollowUp}
                className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                  mode === m
                    ? 'border-foreground bg-accent text-accent-foreground'
                    : 'border-border bg-background text-muted-foreground hover:text-foreground'
                }`}
              >
                {m === 'full' ? 'Full' : m.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-5 px-4 py-8 sm:px-6">
        <ByokRequiredBanner featureLabel="Speaking Simulator" />
        <MicCheckBanner />
        {/* Topic Bar + Topic Wheel + Voice Settings */}
        <div className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={customTopic}
              onChange={(e) => setCustomTopic(e.target.value)}
              placeholder="Topik opsional (misal: Technology, Hometown, Environment)..."
              className="flex-1 rounded-xl border border-input bg-card px-3.5 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setIsWheelOpen(true)}
              disabled={orbState === 'recording' || evaluating || loadingFollowUp}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-xs font-bold text-foreground hover:bg-muted disabled:opacity-50"
            >
              <Dices className="h-3.5 w-3.5 text-streak" />
              Putar Roda Topik
            </button>
            <button
              type="button"
              onClick={() => void fetchQuestions(mode)}
              disabled={loadingQuestion || orbState === 'recording' || evaluating || loadingFollowUp}
              className="stamp-btn inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingQuestion ? 'animate-spin' : ''}`} />
              Soal Baru
            </button>
          </div>

          <div className="paper flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs text-foreground">
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1.5">
                <span className="text-muted-foreground">Suara:</span>
                <select
                  value={voiceEngine}
                  onChange={(e) => setVoiceEngine(e.target.value as TtsEngine)}
                  className="rounded-lg border border-input bg-background px-2 py-1 text-xs font-semibold text-foreground focus:outline-none"
                >
                  <option value="gemini">Gemini Natural</option>
                  <option value="browser">Browser TTS</option>
                </select>
              </label>

              {voiceEngine === 'gemini' && (
                <label className="flex items-center gap-1.5">
                  <span className="text-muted-foreground">Examiner:</span>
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
                <span className="text-muted-foreground">Persona:</span>
                <select
                  value={persona}
                  onChange={(e) => setPersona(e.target.value as CoachPersona)}
                  className="rounded-lg border border-input bg-background px-2 py-1 text-xs font-semibold text-foreground focus:outline-none"
                >
                  <option value="buddy">Santai &amp; Bercanda</option>
                  <option value="coach">Supportive Coach</option>
                  <option value="strict">Strict Examiner</option>
                </select>
              </label>

              <label className="flex items-center gap-1.5">
                <span className="text-muted-foreground">Aksen:</span>
                <select
                  value={accent}
                  onChange={(e) => setAccent(e.target.value as TtsAccent)}
                  className="rounded-lg border border-input bg-background px-2 py-1 text-xs font-semibold text-foreground focus:outline-none"
                >
                  <option value="en-GB">British (UK)</option>
                  <option value="en-US">American (US)</option>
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
                  <option value={0.85}>0.85x</option>
                  <option value={0.96}>1.0x</option>
                  <option value={1.1}>1.1x</option>
                </select>
              </label>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={autoSpeak}
                onChange={(e) => setAutoSpeak(e.target.checked)}
                className="accent-accent-strong"
              />
              <span>Auto-bacakan soal</span>
            </label>
          </div>
        </div>

        {/* Guided Full Simulation Stepper */}
        {isGuidedFull && (
          <section className="paper p-4">
            <div className="grid grid-cols-3 gap-2">
              {questions.map((q, idx) => {
                const isDone = idx < currentPartIndex;
                const isActive = idx === currentPartIndex;
                return (
                  <div
                    key={q.id || idx}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                      isActive
                        ? 'border-foreground bg-accent text-accent-foreground'
                        : isDone
                          ? 'border-border bg-muted text-foreground'
                          : 'border-border bg-background text-muted-foreground'
                    }`}
                  >
                    {isDone ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-accent-strong" />
                    ) : (
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-border bg-card text-[11px] font-bold">
                        {q.part}
                      </span>
                    )}
                    <span className="truncate">
                      Part {q.part}:{' '}
                      {q.part === 1 ? 'Interview' : q.part === 2 ? 'Cue Card' : 'Discussion'}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {error && (
          <div className="rounded-xl border border-danger/50 bg-danger/10 p-4 text-xs font-medium text-danger">
            {error}
          </div>
        )}

        {/* Voice Orb + Real-Time Mic Visualizer + Recorder */}
        <section className="paper paper-ink flex flex-col items-center justify-center p-6 text-center">
          <VoiceOrb state={orbState} micLevel={micLevel} eqBars={eqBars} />

          <p className="mt-3 text-xs font-bold uppercase tracking-wider text-muted-foreground tabular-nums">
            {orbState === 'idle' &&
              (activeFollowUp
                ? 'Jawab Pertanyaan Follow-up Examiner'
                : isGuidedFull
                  ? `Langkah ${currentPartIndex + 1} dari ${questions.length} • Siap Merekam Part ${activeQuestion?.part ?? currentPartIndex + 1}`
                  : 'Siap Merekam Jawaban')}
            {orbState === 'speaking' && 'AI Examiner Sedang Berbicara...'}
            {orbState === 'recording' && `Merekam Suara • ${formatTime(recordSeconds)}`}
            {orbState === 'analyzing' &&
              (loadingFollowUp
                ? 'Examiner Sedang Menyimak & Menyiapkan Follow-up...'
                : 'Gemini AI Sedang Menilai Jawaban Anda...')}
          </p>

          {orbState === 'recording' && activeQuestion?.part === 2 && (
            <div className="mt-3 w-full max-w-sm space-y-1">
              <div className="flex justify-between text-[11px] text-muted-foreground tabular-nums">
                <span>Target Monolog Part 2</span>
                <span className={recordSeconds >= 90 ? 'font-bold text-accent-strong' : ''}>
                  {recordSeconds}s / 120s (Min. 90s)
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-border">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.min(100, (recordSeconds / 120) * 100)}%`,
                    backgroundColor:
                      recordSeconds >= 90 ? 'var(--accent-strong)' : 'var(--streak)',
                  }}
                />
              </div>
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={speakPrompt}
              disabled={
                visibleQuestions.length === 0 ||
                orbState === 'recording' ||
                evaluating ||
                loadingFollowUp
              }
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-muted px-4 py-2.5 text-xs font-bold text-foreground hover:brightness-95 disabled:opacity-50"
            >
              <Volume2 className="h-4 w-4 text-skill-reading" />
              {activeFollowUp ? 'Ulangi Follow-up' : 'Bacakan Soal'}
            </button>

            {orbState !== 'recording' ? (
              <button
                type="button"
                onClick={startRecording}
                disabled={
                  visibleQuestions.length === 0 || loadingQuestion || evaluating || loadingFollowUp
                }
                className="stamp-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs disabled:opacity-50"
              >
                <Mic className="h-4 w-4" />
                {audioBlob ? 'Rekam Ulang' : 'Mulai Rekam'}
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex items-center gap-2 rounded-xl border border-foreground bg-danger px-5 py-2.5 text-xs font-bold text-white shadow-[3px_3px_0_0_var(--ink-shadow)]"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                Stop Rekaman
              </button>
            )}

            {activeQuestion?.part === 2 && orbState !== 'recording' && !activeFollowUp && (
              <button
                type="button"
                onClick={() => setPrepSeconds(60)}
                disabled={evaluating || loadingFollowUp}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs font-bold text-streak hover:bg-muted tabular-nums"
              >
                <Clock className="h-3.5 w-3.5" />
                {prepSeconds !== null ? `Prep: ${prepSeconds}s` : 'Timer Prep 1 Menit'}
              </button>
            )}
          </div>

          {audioUrl && orbState !== 'recording' && (
            <div className="mt-5 flex w-full max-w-lg flex-col items-center gap-3 rounded-xl border border-border bg-muted/60 p-4">
              <audio src={audioUrl} controls className="h-9 w-full" />

              {hasNextFullPart ? (
                <button
                  type="button"
                  onClick={handleSaveAndNextPart}
                  disabled={evaluating || loadingFollowUp}
                  className="stamp-btn inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs"
                >
                  Simpan &amp; Lanjut ke Part {questions[currentPartIndex + 1]?.part}
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <div className="grid w-full gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={handleRequestFollowUp}
                    disabled={evaluating || loadingFollowUp}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-bold text-foreground hover:bg-muted disabled:opacity-60"
                  >
                    {loadingFollowUp ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Menyiapkan...
                      </>
                    ) : (
                      <>
                        <MessageSquarePlus className="h-4 w-4 text-skill-reading" />
                        Lanjut Follow-up AI
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleEvaluate}
                    disabled={evaluating || loadingFollowUp}
                    className="stamp-btn inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs disabled:opacity-60"
                  >
                    {evaluating ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Menilai...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        Selesai &amp; Nilai Band
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Interactive Follow-up Log */}
        {(turns.length > 0 || activeFollowUp) && (
          <section className="paper space-y-3 p-5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-skill-reading">
              Sesi Tanya-Jawab Interaktif
            </h2>
            <div className="space-y-3">
              {turns.map((turn, idx) => (
                <div
                  key={idx}
                  className="space-y-1.5 rounded-xl border border-border bg-muted/60 p-3.5 text-xs"
                >
                  <p className="text-muted-foreground">
                    <span className="font-bold text-skill-reading">Examiner:</span> {turn.question}
                  </p>
                  <p className="text-foreground">
                    <span className="font-bold text-accent-strong">Anda:</span>{' '}
                    {turn.userTranscript}
                  </p>
                  {turn.examinerReaction && (
                    <p className="italic text-muted-foreground">“{turn.examinerReaction}”</p>
                  )}
                </div>
              ))}
              {activeFollowUp && (
                <div className="rounded-xl border border-foreground/30 bg-accent/20 p-4">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-accent-strong">
                    Pertanyaan Follow-up Aktif
                  </span>
                  <p className="mt-1 text-sm font-bold text-foreground">{activeFollowUp}</p>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Active Questions Display */}
        <section ref={cardRef} className="space-y-4">
          {loadingQuestion ? (
            <div className="paper flex items-center justify-center gap-2 p-10 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-accent-strong" />
              Menyiapkan soal IELTS Speaking...
            </div>
          ) : (
            visibleQuestions.map((q) => (
              <div key={q.id} className="question-card paper space-y-3 p-5">
                <div className="flex items-center justify-between">
                  <span className="sticker">Part {q.part}</span>
                  <span className="text-xs font-semibold text-muted-foreground">
                    Topic: {q.topic}
                  </span>
                </div>
                <p className="prose-reading text-base font-semibold text-foreground">
                  {q.prompt}
                </p>

                {q.cueCardPoints && q.cueCardPoints.length > 0 && (
                  <div className="rounded-xl border border-border bg-muted/60 p-4">
                    <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                      You should say:
                    </p>
                    <ul className="list-disc space-y-1 pl-5 text-sm text-foreground">
                      {q.cueCardPoints.map((pt, idx) => (
                        <li key={idx}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {q.followUpQuestions && q.followUpQuestions.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                      Follow-up Questions:
                    </p>
                    <ul className="list-disc space-y-1 pl-5 text-sm text-foreground">
                      {q.followUpQuestions.map((fq, idx) => (
                        <li key={idx}>{fq}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))
          )}
        </section>

        {/* Optional Notes for Part 2 */}
        {activeQuestion?.part === 2 && (
          <section className="paper p-4">
            <label className="mb-2 block text-xs font-semibold text-muted-foreground">
              Catatan Persiapan Cue Card (Scratchpad — tidak dinilai AI)
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catat poin-poin kata kunci sebelum berbicara..."
              className="w-full rounded-xl border border-input bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none"
            />
          </section>
        )}
      </main>

      <TopicWheelModal
        isOpen={isWheelOpen}
        onClose={() => setIsWheelOpen(false)}
        onSelectTopic={(topic) => {
          setCustomTopic(topic);
          void fetchQuestions(mode, topic);
        }}
      />
    </div>
  );
}

export default function PracticePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
          Memuat ruang simulasi...
        </div>
      }
    >
      <PracticeContent />
    </Suspense>
  );
}
