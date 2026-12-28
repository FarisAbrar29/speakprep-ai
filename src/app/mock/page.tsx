'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  Headphones,
  Loader2,
  Mic,
  Pause,
  Play,
  Printer,
  RotateCcw,
  SkipForward,
  Square,
  Trophy,
} from 'lucide-react';
import { AnswerMap, CambridgeQuestionList } from '@/components/CambridgeQuestionList';
import { ByokRequiredBanner } from '@/components/ByokRequiredBanner';
import { MicCheckBanner } from '@/components/MicCheckBanner';
import { ThemeToggle } from '@/components/ThemeToggle';
import type { ListeningSet, ReadingPassage } from '@/data/ieltsContentTypes';
import { LISTENING_SETS } from '@/data/listening';
import { READING_PASSAGES } from '@/data/reading';
import {
  buildRecordedAudioBlob,
  createBestAudioRecorder,
} from '@/lib/audioRecorder';
import { saveAudioBlob } from '@/lib/audioStorage';
import { accuracyToBand, gradeQuestion } from '@/lib/grading';
import {
  getLocalDateKey,
  getMockExams,
  getSavedApiKey,
  saveListeningSession,
  saveMockExam,
  saveReadingSession,
  saveSession,
  saveWritingSession,
} from '@/lib/storage';
import { uploadSpeakingAudioToCloud } from '@/lib/supabase/audioSync';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { playSpeech, TtsAccent, TtsEngine, TtsVoiceName } from '@/lib/ttsClient';
import { confirmLeaveIfActive, useSessionGuard } from '@/lib/useSessionGuard';
import {
  MockExamRecord,
  SpeakingEvaluation,
  SpeakingQuestion,
  WritingEvaluation,
  WritingPromptItem,
} from '@/types/ielts';

type MockStage =
  | 'intro'
  | 'listening'
  | 'reading'
  | 'writing'
  | 'speaking'
  | 'report';

const SPEAKER_VOICES: TtsVoiceName[] = ['Kore', 'Fenrir', 'Aoede', 'Puck'];

const FALLBACK_WRITING_PROMPT: WritingPromptItem = {
  taskType: 'task2',
  topic: 'Remote Work & Urban Life',
  prompt:
    'Many companies now allow employees to work remotely from home rather than commuting to city offices. Do the advantages of this trend outweigh the disadvantages? Give reasons for your answer and include relevant examples.',
  minWords: 250,
  recommendedMinutes: 40,
  tipsId: [
    'Tulis paragraf pembuka yang jelas menyatakan posisi Anda (keuntungan lebih besar atau sebaliknya).',
    'Gunakan 2 paragraf isi dengan contoh nyata dan kata penghubung akademik.',
  ],
};

const FALLBACK_SPEAKING_QUESTION: SpeakingQuestion = {
  id: 'mock-p2-fallback',
  part: 2,
  topic: 'A Meaningful Challenge You Overcame',
  prompt:
    'Describe a significant challenge you faced in your study or work and how you overcame it.',
  cueCardPoints: [
    'What the challenge was',
    'When and why it happened',
    'How you dealt with it',
    'And explain what you learned from the experience',
  ],
};

export default function FullMockExamPage() {
  const ttsHandleRef = useRef<{ stop: () => void } | null>(null);
  const autoAdvanceRef = useRef(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [stage, setStage] = useState<MockStage>('intro');
  const [difficulty, setDifficulty] = useState<'standard' | 'easy' | 'medium' | 'hard'>(
    'standard'
  );
  const [pastMocks, setPastMocks] = useState<MockExamRecord[]>([]);

  // Stage 1: Listening
  const [listeningSet, setListeningSet] = useState<ListeningSet>(LISTENING_SETS[0]);
  const [listeningAnswers, setListeningAnswers] = useState<AnswerMap>({});
  const [listeningEngine, setListeningEngine] = useState<TtsEngine>('gemini');
  const [listeningAccent, setListeningAccent] = useState<TtsAccent>('en-GB');
  const [listeningPlaying, setListeningPlaying] = useState(false);
  const [listeningLineIdx, setListeningLineIdx] = useState(0);
  const [listeningBand, setListeningBand] = useState(0);
  const [listeningSessionId, setListeningSessionId] = useState('');

  // Stage 2: Reading
  const [readingPassage, setReadingPassage] = useState<ReadingPassage>(
    READING_PASSAGES[0]
  );
  const [readingAnswers, setReadingAnswers] = useState<AnswerMap>({});
  const [readingSecondsLeft, setReadingSecondsLeft] = useState(20 * 60);
  const [readingBand, setReadingBand] = useState(0);
  const [readingSessionId, setReadingSessionId] = useState('');

  // Stage 3: Writing
  const [writingPrompt, setWritingPrompt] = useState<WritingPromptItem>(
    FALLBACK_WRITING_PROMPT
  );
  const [loadingWritingPrompt, setLoadingWritingPrompt] = useState(false);
  const [essay, setEssay] = useState('');
  const [writingSecondsLeft, setWritingSecondsLeft] = useState(40 * 60);
  const [evaluatingWriting, setEvaluatingWriting] = useState(false);
  const [writingBand, setWritingBand] = useState(0);
  const [writingSessionId, setWritingSessionId] = useState('');

  // Stage 4: Speaking
  const [speakingQuestion, setSpeakingQuestion] = useState<SpeakingQuestion>(
    FALLBACK_SPEAKING_QUESTION
  );
  const [loadingSpeakingQ, setLoadingSpeakingQ] = useState(false);
  const [prepSeconds, setPrepSeconds] = useState<number | null>(60);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [speakingBlob, setSpeakingBlob] = useState<Blob | null>(null);
  const [speakingAudioUrl, setSpeakingAudioUrl] = useState<string | null>(null);
  const [evaluatingSpeaking, setEvaluatingSpeaking] = useState(false);
  const [speakingBand, setSpeakingBand] = useState(0);
  const playListeningAtRef = useRef<
    ((lineIndex: number, continueAfter: boolean) => void) | null
  >(null);

  const [finalReport, setFinalReport] = useState<MockExamRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setPastMocks(getMockExams());
    });
    return () => {
      cancelled = true;
      autoAdvanceRef.current = false;
      const prev = ttsHandleRef.current;
      ttsHandleRef.current = null;
      prev?.stop();
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    return () => {
      if (speakingAudioUrl) URL.revokeObjectURL(speakingAudioUrl);
    };
  }, [speakingAudioUrl]);

  // Timers for Reading, Writing, and Speaking Prep
  useEffect(() => {
    if (stage !== 'reading') return;
    const id = setInterval(() => {
      setReadingSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [stage]);

  useEffect(() => {
    if (stage !== 'writing' || evaluatingWriting) return;
    const id = setInterval(() => {
      setWritingSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [stage, evaluatingWriting]);

  useEffect(() => {
    if (stage !== 'speaking' || prepSeconds === null || prepSeconds <= 0) return;
    const id = setInterval(() => {
      setPrepSeconds((s) => (s && s > 1 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [stage, prepSeconds]);

  const isExamActive =
    stage === 'listening' ||
    stage === 'reading' ||
    stage === 'writing' ||
    stage === 'speaking';
  useSessionGuard(isExamActive);

  const stopAudio = useCallback(() => {
    autoAdvanceRef.current = false;
    const prev = ttsHandleRef.current;
    ttsHandleRef.current = null;
    prev?.stop();
    setListeningPlaying(false);
  }, []);

  const speakerVoiceMap = useMemo(() => {
    const map = new Map<string, TtsVoiceName>();
    let idx = 0;
    for (const line of listeningSet.script) {
      if (!map.has(line.speaker)) {
        map.set(line.speaker, SPEAKER_VOICES[idx % SPEAKER_VOICES.length]);
        idx++;
      }
    }
    return map;
  }, [listeningSet]);

  const playListeningAt = useCallback(
    (lineIndex: number, continueAfter: boolean) => {
      if (lineIndex < 0 || lineIndex >= listeningSet.script.length) {
        stopAudio();
        return;
      }
      const prev = ttsHandleRef.current;
      ttsHandleRef.current = null;
      prev?.stop();
      autoAdvanceRef.current = continueAfter;
      setListeningLineIdx(lineIndex);
      setListeningPlaying(true);

      const line = listeningSet.script[lineIndex];
      ttsHandleRef.current = playSpeech({
        text: line.text,
        engine: listeningEngine,
        voiceName: speakerVoiceMap.get(line.speaker) ?? 'Kore',
        accent: listeningAccent,
        lang: 'en',
        rate: 1.0,
        onEnd: (wasStopped) => {
          if (
            !wasStopped &&
            autoAdvanceRef.current &&
            lineIndex + 1 < listeningSet.script.length
          ) {
            playListeningAtRef.current?.(lineIndex + 1, true);
          } else if (!wasStopped) {
            autoAdvanceRef.current = false;
            setListeningPlaying(false);
          }
        },
      });
    },
    [listeningAccent, listeningEngine, listeningSet, speakerVoiceMap, stopAudio]
  );

  useEffect(() => {
    playListeningAtRef.current = playListeningAt;
  }, [playListeningAt]);

  const handleStartMockExam = () => {
    setError(null);
    stopAudio();

    const matchingListening =
      difficulty === 'standard'
        ? LISTENING_SETS
        : LISTENING_SETS.filter((s) => s.level === difficulty);
    const matchingReading =
      difficulty === 'standard'
        ? READING_PASSAGES
        : READING_PASSAGES.filter((p) => p.level === difficulty);

    const chosenL =
      matchingListening[Math.floor(Math.random() * matchingListening.length)] ??
      LISTENING_SETS[0];
    const chosenR =
      matchingReading[Math.floor(Math.random() * matchingReading.length)] ??
      READING_PASSAGES[0];

    setListeningSet(chosenL);
    setListeningAnswers({});
    setListeningLineIdx(0);
    setListeningBand(0);
    setListeningSessionId('');

    setReadingPassage(chosenR);
    setReadingAnswers({});
    setReadingSecondsLeft(chosenR.minutes * 60);
    setReadingBand(0);
    setReadingSessionId('');

    setEssay('');
    setWritingSecondsLeft(40 * 60);
    setWritingBand(0);
    setWritingSessionId('');

    setPrepSeconds(60);
    setRecording(false);
    setRecordSeconds(0);
    setSpeakingBlob(null);
    if (speakingAudioUrl) URL.revokeObjectURL(speakingAudioUrl);
    setSpeakingAudioUrl(null);
    setSpeakingBand(0);
    setFinalReport(null);

    setStage('listening');
  };

  const handleFinishListening = () => {
    stopAudio();
    let correctCount = 0;
    for (const q of listeningSet.questions) {
      if (gradeQuestion(q, listeningAnswers[q.id]).correct) correctCount++;
    }
    const band = accuracyToBand(correctCount, listeningSet.questions.length);
    const id = crypto.randomUUID();

    saveListeningSession({
      id,
      createdAt: new Date().toISOString(),
      dateKey: getLocalDateKey(),
      setId: listeningSet.id,
      title: listeningSet.title,
      part: listeningSet.part,
      level: listeningSet.level,
      topic: listeningSet.topic,
      accent: listeningAccent,
      durationSeconds: listeningSet.minutes * 60,
      totalQuestions: listeningSet.questions.length,
      correctCount,
      evaluation: { overallBand: band },
    });

    setListeningBand(band);
    setListeningSessionId(id);
    setReadingSecondsLeft(readingPassage.minutes * 60);
    setStage('reading');
  };

  const prepareWritingPrompt = async () => {
    setLoadingWritingPrompt(true);
    try {
      const apiKey = getSavedApiKey();
      const res = await fetch('/api/writing/prompt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { 'x-gemini-api-key': apiKey } : {}),
        },
        body: JSON.stringify({ taskType: 'task2' }),
      });
      const data = (await res.json()) as { promptItem?: WritingPromptItem };
      if (res.ok && data.promptItem) {
        setWritingPrompt(data.promptItem);
      } else {
        setWritingPrompt(FALLBACK_WRITING_PROMPT);
      }
    } catch {
      setWritingPrompt(FALLBACK_WRITING_PROMPT);
    } finally {
      setLoadingWritingPrompt(false);
    }
  };

  const handleFinishReading = () => {
    let correctCount = 0;
    for (const q of readingPassage.questions) {
      if (gradeQuestion(q, readingAnswers[q.id]).correct) correctCount++;
    }
    const band = accuracyToBand(correctCount, readingPassage.questions.length);
    const id = crypto.randomUUID();
    const spent = Math.max(10, readingPassage.minutes * 60 - readingSecondsLeft);

    saveReadingSession({
      id,
      createdAt: new Date().toISOString(),
      dateKey: getLocalDateKey(),
      passageId: readingPassage.id,
      title: readingPassage.title,
      level: readingPassage.level,
      topic: readingPassage.topic,
      durationSeconds: spent,
      totalQuestions: readingPassage.questions.length,
      correctCount,
      evaluation: { overallBand: band },
    });

    setReadingBand(band);
    setReadingSessionId(id);
    setWritingSecondsLeft(40 * 60);
    setStage('writing');
    void prepareWritingPrompt();
  };

  const prepareSpeakingQuestion = async () => {
    setLoadingSpeakingQ(true);
    try {
      const apiKey = getSavedApiKey();
      const res = await fetch('/api/question', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { 'x-gemini-api-key': apiKey } : {}),
        },
        body: JSON.stringify({ mode: 'part2' }),
      });
      const data = (await res.json()) as { questions?: SpeakingQuestion[] };
      if (res.ok && data.questions?.[0]) {
        setSpeakingQuestion(data.questions[0]);
      } else {
        setSpeakingQuestion(FALLBACK_SPEAKING_QUESTION);
      }
    } catch {
      setSpeakingQuestion(FALLBACK_SPEAKING_QUESTION);
    } finally {
      setLoadingSpeakingQ(false);
    }
  };

  const handleFinishWriting = async () => {
    if (essay.trim().split(/\s+/).filter(Boolean).length < 30) {
      setError('Tulis minimal 30 kata agar AI dapat menilai kemampuan Writing Anda.');
      return;
    }

    setEvaluatingWriting(true);
    setError(null);

    try {
      const apiKey = getSavedApiKey();
      const formData = new FormData();
      formData.append('taskType', 'task2');
      formData.append('prompt', writingPrompt.prompt);
      formData.append('essay', essay);

      const res = await fetch('/api/writing/evaluate', {
        method: 'POST',
        headers: {
          ...(apiKey ? { 'x-gemini-api-key': apiKey } : {}),
        },
        body: formData,
      });

      const data = (await res.json()) as {
        evaluation?: WritingEvaluation;
        error?: string;
      };
      if (!res.ok || !data.evaluation) {
        throw new Error(data.error ?? 'Gagal menilai esai Writing.');
      }

      const id = crypto.randomUUID();
      const spent = Math.max(15, 40 * 60 - writingSecondsLeft);

      saveWritingSession({
        id,
        createdAt: new Date().toISOString(),
        dateKey: getLocalDateKey(),
        taskType: 'task2',
        topic: writingPrompt.topic,
        prompt: writingPrompt.prompt,
        essay,
        durationSeconds: spent,
        evaluation: data.evaluation,
      });

      setWritingBand(data.evaluation.overallBand);
      setWritingSessionId(id);
      setPrepSeconds(60);
      setStage('speaking');
      void prepareSpeakingQuestion();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghubungi Gemini AI.');
    } finally {
      setEvaluatingWriting(false);
    }
  };

  const startSpeakingRecording = async () => {
    if (recording || evaluatingSpeaking) return;
    setError(null);
    setPrepSeconds(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const { recorder, mimeType: selectedMime } = createBestAudioRecorder(stream);
      mediaRecorderRef.current = recorder;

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
          setSpeakingBlob(blob);
          if (speakingAudioUrl) URL.revokeObjectURL(speakingAudioUrl);
          setSpeakingAudioUrl(URL.createObjectURL(blob));
        }
      };

      recorder.start(250);
      setRecording(true);
      setRecordSeconds(0);
      recordTimerRef.current = setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setError('Gagal mengakses mikrofon. Izinkan mikrofon lalu coba lagi.');
    }
  };

  const stopSpeakingRecording = () => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    setRecording(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleFinishSpeaking = async () => {
    if (!speakingBlob) {
      setError('Rekam jawaban Speaking Anda terlebih dahulu.');
      return;
    }

    setEvaluatingSpeaking(true);
    setError(null);

    try {
      const apiKey = getSavedApiKey();
      const formData = new FormData();
      formData.append('mode', 'part2');
      formData.append('persona', 'coach');
      formData.append('questions', JSON.stringify([speakingQuestion]));
      formData.append('audios', speakingBlob, 'mock-part2.webm');
      formData.append('audioLabels', JSON.stringify(['Part 2']));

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
        throw new Error(data.error ?? 'Gagal mengevaluasi rekaman Speaking.');
      }

      const id = crypto.randomUUID();
      await saveAudioBlob(id, speakingBlob);

      let cloudAudioPath: string | undefined;
      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        const { data: userData } = await supabase.auth.getUser();
        if (userData.user) {
          const uploadedPath = await uploadSpeakingAudioToCloud(
            supabase,
            userData.user.id,
            id,
            speakingBlob
          );
          if (uploadedPath) cloudAudioPath = uploadedPath;
        }
      }

      saveSession({
        id,
        createdAt: new Date().toISOString(),
        dateKey: getLocalDateKey(),
        mode: 'part2',
        persona: 'coach',
        topic: speakingQuestion.topic,
        durationSeconds: Math.max(10, recordSeconds),
        questions: [speakingQuestion],
        evaluation: data.evaluation,
        ...(cloudAudioPath ? { cloudAudioPath } : {}),
      });

      const spBand = data.evaluation.overallBand;
      setSpeakingBand(spBand);

      const overall =
        Math.round(((listeningBand + readingBand + writingBand + spBand) / 4) * 2) / 2;

      const record: MockExamRecord = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        dateKey: getLocalDateKey(),
        overallBand: overall,
        listeningBand,
        readingBand,
        writingBand,
        speakingBand: spBand,
        listeningTitle: listeningSet.title,
        readingTitle: readingPassage.title,
        writingTopic: writingPrompt.topic,
        speakingTopic: speakingQuestion.topic,
        sessionIds: {
          listeningId: listeningSessionId,
          readingId: readingSessionId,
          writingId: writingSessionId,
          speakingId: id,
        },
      };

      saveMockExam(record);
      setFinalReport(record);
      setPastMocks(getMockExams());
      setStage('report');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghubungi Gemini AI.');
    } finally {
      setEvaluatingSpeaking(false);
    }
  };

  const wordCount = useMemo(
    () => essay.trim().split(/\s+/).filter(Boolean).length,
    [essay]
  );

  const formatTimer = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const stepsMeta: { key: MockStage; label: string; band?: number }[] = [
    { key: 'listening', label: '1. Listening', band: listeningBand || undefined },
    { key: 'reading', label: '2. Reading', band: readingBand || undefined },
    { key: 'writing', label: '3. Writing', band: writingBand || undefined },
    { key: 'speaking', label: '4. Speaking', band: speakingBand || undefined },
    {
      key: 'report',
      label: '5. Rapor Overall',
      band: finalReport?.overallBand,
    },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="no-print sticky top-0 z-30 border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              onClick={(e) => {
                if (!confirmLeaveIfActive(isExamActive)) {
                  e.preventDefault();
                  return;
                }
                stopAudio();
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
              Dashboard
            </Link>
            <span className="hidden h-4 w-px bg-border sm:inline-block" />
            <span className="sticker">
              <Trophy className="h-3 w-3" />
              Full IELTS Mock Exam (4 Skill)
            </span>
          </div>

          <div className="flex items-center gap-2">
            {stage === 'report' && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold hover:bg-muted"
              >
                <Printer className="h-3.5 w-3.5" />
                Unduh Rapor PDF
              </button>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <ByokRequiredBanner
          featureLabel="Full Mock Exam (tahap Writing & Speaking)"
          className="no-print"
        />
        {stage !== 'intro' && (
          <section className="no-print paper p-3.5">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {stepsMeta.map((st) => {
                const active = stage === st.key;
                const done = Boolean(st.band);
                return (
                  <div
                    key={st.key}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs transition ${
                      active
                        ? 'border-foreground bg-accent/25 font-bold text-foreground'
                        : done
                          ? 'border-accent-strong/40 bg-muted/60 font-semibold text-foreground'
                          : 'border-border bg-background text-muted-foreground'
                    }`}
                  >
                    <span className="truncate">{st.label}</span>
                    {st.band ? (
                      <span className="rounded bg-accent px-1.5 py-0.5 text-[10px] font-extrabold text-accent-foreground tabular-nums">
                        {st.band.toFixed(1)}
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {error && (
          <div className="rounded-xl border border-danger/50 bg-danger/10 p-3.5 text-xs font-medium text-danger">
            {error}
          </div>
        )}

        {/* INTRO */}
        {stage === 'intro' && (
          <>
            <section className="paper paper-ink space-y-5 p-6">
              <div className="space-y-2">
                <span className="sticker">
                  <Trophy className="h-3 w-3" />
                  Simulasi Ujian IELTS Resmi 4 Skill
                </span>
                <h1 className="display text-3xl text-foreground">
                  Full IELTS <span className="hl">Mock Exam</span> Beruntun
                </h1>
                <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
                  Uji stamina &amp; kesiapan Anda dalam 4 tahap berurutan: <strong>Listening</strong> → <strong>Reading</strong> → <strong>Writing (Task 2)</strong> → <strong>Speaking (Part 2)</strong>, lalu dapatkan <strong>1 Rapor Overall IELTS Band</strong> resmi (rata-rata pembulatan ke 0.5 terdekat).
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-4 text-xs">
                {[
                  { icon: Headphones, title: '1. Listening', desc: '1 set dialog/monolog TTS + soal Cambridge' },
                  { icon: BookOpen, title: '2. Reading', desc: '1 bacaan akademik + timer 20 menit' },
                  { icon: FileText, title: '3. Writing', desc: 'Task 2 Essay dinilai 4 rubrik AI' },
                  { icon: Mic, title: '4. Speaking', desc: 'Part 2 Cue Card + audio dinilai AI' },
                ].map((c) => {
                  const Icon = c.icon;
                  return (
                    <div key={c.title} className="rounded-xl border border-border bg-muted/50 p-3.5 space-y-1">
                      <Icon className="h-4 w-4 text-accent-strong" />
                      <p className="font-bold text-foreground">{c.title}</p>
                      <p className="text-[11px] text-muted-foreground">{c.desc}</p>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
                <label className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-muted-foreground">Tingkat Soal Listening/Reading:</span>
                  <select
                    value={difficulty}
                    onChange={(e) =>
                      setDifficulty(
                        e.target.value as 'standard' | 'easy' | 'medium' | 'hard'
                      )
                    }
                    className="rounded-xl border border-input bg-background px-3 py-2 text-xs font-bold text-foreground"
                  >
                    <option value="standard">Acak / Campuran</option>
                    <option value="easy">Easy (Band 5.5–6.0)</option>
                    <option value="medium">Medium (Band 6.5–7.0)</option>
                    <option value="hard">Hard (Band 7.5+)</option>
                  </select>
                </label>

                <button
                  type="button"
                  onClick={handleStartMockExam}
                  className="stamp-btn inline-flex items-center gap-2 rounded-xl px-6 py-3 text-xs"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Mulai Full Mock Exam Sekarang
                </button>
              </div>
            </section>

            {pastMocks.length > 0 && (
              <section className="space-y-3">
                <h2 className="display-sm text-foreground">Riwayat Mock Exam Anda</h2>
                <div className="grid gap-3 md:grid-cols-2">
                  {pastMocks.map((m) => (
                    <div key={m.id} className="paper flex items-center justify-between gap-4 p-4">
                      <div className="space-y-1 min-w-0">
                        <p className="text-xs font-bold text-muted-foreground tabular-nums">
                          {m.dateKey}
                        </p>
                        <p className="truncate text-sm font-bold text-foreground">
                          L {m.listeningBand.toFixed(1)} • R {m.readingBand.toFixed(1)} • W{' '}
                          {m.writingBand.toFixed(1)} • S {m.speakingBand.toFixed(1)}
                        </p>
                        <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                          <Link
                            href={`/writing/${m.sessionIds.writingId}`}
                            className="text-skill-writing hover:underline"
                          >
                            Rapor Writing
                          </Link>
                          <Link
                            href={`/result/${m.sessionIds.speakingId}`}
                            className="text-skill-speaking hover:underline"
                          >
                            Rapor Speaking
                          </Link>
                        </div>
                      </div>
                      <div className="flex flex-col items-center rounded-xl border border-foreground/75 bg-accent px-4 py-2 text-accent-foreground tabular-nums">
                        <span className="text-[9px] font-bold uppercase">Overall</span>
                        <span className="text-2xl font-extrabold">
                          {m.overallBand.toFixed(1)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {/* STAGE 1: LISTENING */}
        {stage === 'listening' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <div className="paper paper-ink space-y-4 p-5 lg:sticky lg:top-20">
                <div>
                  <span className="text-[11px] font-bold uppercase text-skill-listening">
                    Tahap 1/4 • Listening Part {listeningSet.part}
                  </span>
                  <h2 className="display-sm text-foreground">{listeningSet.title}</h2>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <select
                    value={listeningEngine}
                    disabled={listeningPlaying}
                    onChange={(e) => setListeningEngine(e.target.value as TtsEngine)}
                    className="rounded-lg border border-input bg-background px-2.5 py-2 text-xs font-semibold"
                  >
                    <option value="gemini">Gemini Natural TTS</option>
                    <option value="browser">Browser TTS</option>
                  </select>
                  <select
                    value={listeningAccent}
                    disabled={listeningPlaying}
                    onChange={(e) => setListeningAccent(e.target.value as TtsAccent)}
                    className="rounded-lg border border-input bg-background px-2.5 py-2 text-xs font-semibold"
                  >
                    <option value="en-GB">British (UK)</option>
                    <option value="en-AU">Australian (AU)</option>
                    <option value="en-US">American (US)</option>
                  </select>
                </div>

                <div className="rounded-xl border border-border bg-muted/60 p-4 space-y-3">
                  <div className="flex justify-between text-xs tabular-nums">
                    <span className="font-bold">
                      {listeningSet.script[listeningLineIdx]?.speaker ?? 'AUDIO'}
                    </span>
                    <span className="text-muted-foreground">
                      Baris {listeningLineIdx + 1} / {listeningSet.script.length}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-border">
                    <div
                      className="h-full rounded-full bg-skill-listening transition-all"
                      style={{
                        width: `${
                          ((listeningLineIdx + 1) / listeningSet.script.length) * 100
                        }%`,
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        listeningPlaying
                          ? stopAudio()
                          : playListeningAt(listeningLineIdx, true)
                      }
                      className="stamp-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs"
                    >
                      {listeningPlaying ? (
                        <>
                          <Pause className="h-4 w-4" /> Jeda
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4 fill-current" /> Putar Audio
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        stopAudio();
                        setListeningLineIdx(0);
                      }}
                      className="rounded-xl border border-border bg-card p-2.5 hover:bg-muted"
                    >
                      <Square className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        playListeningAt(
                          Math.min(listeningSet.script.length - 1, listeningLineIdx + 1),
                          listeningPlaying
                        )
                      }
                      className="rounded-xl border border-border bg-card p-2.5 hover:bg-muted"
                    >
                      <SkipForward className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4 lg:col-span-7">
              <CambridgeQuestionList
                questions={listeningSet.questions}
                answers={listeningAnswers}
                onChange={(qId, val) =>
                  setListeningAnswers((prev) => ({ ...prev, [qId]: val }))
                }
                submitted={false}
              />
              <button
                type="button"
                onClick={handleFinishListening}
                className="stamp-btn inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm"
              >
                Selesai Listening → Lanjut ke Reading
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* STAGE 2: READING */}
        {stage === 'reading' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <article className="paper paper-ink max-h-[75vh] space-y-4 overflow-y-auto p-6 lg:col-span-6">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <span className="text-[11px] font-bold uppercase text-skill-reading">
                    Tahap 2/4 • Reading Passage
                  </span>
                  <h2 className="display-sm text-foreground">{readingPassage.title}</h2>
                </div>
                <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted px-2.5 py-1 text-xs font-bold tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-skill-reading" />
                  {formatTimer(readingSecondsLeft)}
                </span>
              </div>
              <div className="prose-reading space-y-4 text-[15px] text-foreground">
                {readingPassage.paragraphs.map((p) => (
                  <div key={p.label} className="flex gap-3">
                    <span className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded border border-border bg-muted font-sans text-xs font-extrabold">
                      {p.label}
                    </span>
                    <p className="leading-relaxed">{p.text}</p>
                  </div>
                ))}
              </div>
            </article>

            <div className="space-y-4 lg:col-span-6">
              <CambridgeQuestionList
                questions={readingPassage.questions}
                answers={readingAnswers}
                onChange={(qId, val) =>
                  setReadingAnswers((prev) => ({ ...prev, [qId]: val }))
                }
                submitted={false}
              />
              <button
                type="button"
                onClick={handleFinishReading}
                className="stamp-btn inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm"
              >
                Selesai Reading → Lanjut ke Writing
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* STAGE 3: WRITING */}
        {stage === 'writing' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="paper paper-ink space-y-3 p-5 lg:col-span-5 h-fit">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase text-skill-writing">
                  Tahap 3/4 • Writing Task 2
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted px-2.5 py-1 text-xs font-bold tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-skill-writing" />
                  {formatTimer(writingSecondsLeft)}
                </span>
              </div>
              {loadingWritingPrompt ? (
                <div className="flex items-center gap-2 py-6 text-xs text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin text-accent-strong" />
                  Menyiapkan prompt Writing Task 2...
                </div>
              ) : (
                <>
                  <h2 className="display-sm text-foreground">{writingPrompt.topic}</h2>
                  <p className="prose-reading rounded-xl border border-border bg-muted/50 p-4 text-sm text-foreground">
                    {writingPrompt.prompt}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Target minimal: <strong>250 kata</strong>.
                  </p>
                </>
              )}
            </div>

            <div className="paper space-y-3 p-5 lg:col-span-7">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-foreground">Lembar Esai Anda</span>
                <span className="rounded-md bg-muted px-2.5 py-0.5 font-bold tabular-nums">
                  {wordCount} / 250 kata
                </span>
              </div>
              <textarea
                rows={13}
                value={essay}
                onChange={(e) => setEssay(e.target.value)}
                disabled={evaluatingWriting}
                placeholder="Tulis esai IELTS Writing Task 2 Anda di sini..."
                className="w-full rounded-xl border border-input bg-background p-4 text-sm leading-relaxed text-foreground focus:border-ring focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleFinishWriting()}
                disabled={evaluatingWriting}
                className="stamp-btn inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm disabled:opacity-60"
              >
                {evaluatingWriting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Menilai Esai dengan Gemini AI...
                  </>
                ) : (
                  <>
                    Nilai Esai → Lanjut ke Speaking
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* STAGE 4: SPEAKING */}
        {stage === 'speaking' && (
          <div className="mx-auto max-w-3xl space-y-4">
            <MicCheckBanner />
            <section className="paper paper-ink space-y-4 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase text-skill-speaking">
                  Tahap 4/4 • Speaking Part 2 Cue Card
                </span>
                {prepSeconds !== null && prepSeconds > 0 && !recording && (
                  <span className="rounded-lg border border-streak/40 bg-streak/15 px-3 py-1 text-xs font-bold text-streak tabular-nums">
                    Waktu Persiapan: {prepSeconds} detik
                  </span>
                )}
              </div>

              {loadingSpeakingQ ? (
                <div className="flex items-center gap-2 py-6 text-xs text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin text-accent-strong" />
                  Menyiapkan Cue Card Speaking...
                </div>
              ) : (
                <>
                  <h2 className="display-sm text-foreground">
                    {speakingQuestion.prompt}
                  </h2>
                  {speakingQuestion.cueCardPoints && (
                    <ul className="list-disc space-y-1.5 rounded-xl border border-border bg-muted/50 py-3 pr-4 pl-8 text-xs text-foreground">
                      {speakingQuestion.cueCardPoints.map((pt, idx) => (
                        <li key={idx}>{pt}</li>
                      ))}
                    </ul>
                  )}
                </>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background p-4">
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-foreground">
                    {recording
                      ? `Merekam jawaban Speaking... (${formatTimer(recordSeconds)})`
                      : speakingBlob
                        ? `Rekaman siap dinilai (${recordSeconds} detik)`
                        : 'Tekan Mulai Rekam jika sudah siap berbicara'}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Target ideal Part 2: 60–120 detik.
                  </p>
                </div>

                {recording ? (
                  <button
                    type="button"
                    onClick={stopSpeakingRecording}
                    className="inline-flex items-center gap-2 rounded-xl bg-danger px-4 py-2.5 text-xs font-bold text-white"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                    Stop Rekam
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void startSpeakingRecording()}
                    disabled={evaluatingSpeaking}
                    className="stamp-btn inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs"
                  >
                    <Mic className="h-4 w-4" />
                    {speakingBlob ? 'Rekam Ulang' : 'Mulai Rekam'}
                  </button>
                )}
              </div>

              {speakingAudioUrl && !recording && (
                <audio src={speakingAudioUrl} controls className="h-9 w-full" />
              )}

              <button
                type="button"
                onClick={() => void handleFinishSpeaking()}
                disabled={evaluatingSpeaking || recording || !speakingBlob}
                className="stamp-btn inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm disabled:opacity-50"
              >
                {evaluatingSpeaking ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Menghitung Rapor Overall 4 Skill...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Nilai Speaking &amp; Terbitkan Rapor Overall
                  </>
                )}
              </button>
            </section>
          </div>
        )}

        {/* STAGE 5: OVERALL REPORT */}
        {stage === 'report' && finalReport && (
          <div className="space-y-6">
            <section className="paper paper-ink flex flex-col justify-between gap-6 p-6 sm:flex-row sm:items-center">
              <div className="space-y-2">
                <span className="sticker">
                  <Award className="h-3 w-3" />
                  Rapor Resmi Mock Exam 4 Skill • {finalReport.dateKey}
                </span>
                <h1 className="display text-3xl text-foreground">
                  Simulasi Full IELTS Selesai!
                </h1>
                <p className="max-w-xl text-xs leading-relaxed text-muted-foreground">
                  Keempat modul tercatat otomatis ke Heatmap, Grafik Tren Band Score, dan Cloud Supabase Anda.
                </p>
                <div className="no-print flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    onClick={handleStartMockExam}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2 text-xs font-bold hover:bg-muted"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Ulangi Mock Exam Baru
                  </button>
                  <Link
                    href="/"
                    className="stamp-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs"
                  >
                    Kembali ke Dashboard
                  </Link>
                </div>
              </div>

              <div className="flex flex-col items-center rounded-2xl border-2 border-foreground/75 bg-accent px-8 py-5 text-accent-foreground shadow-[4px_4px_0_0_var(--ink-shadow)]">
                <span className="text-[11px] font-bold uppercase tracking-wider">
                  Overall IELTS Band
                </span>
                <span className="mt-1 text-5xl font-extrabold tabular-nums">
                  {finalReport.overallBand.toFixed(1)}
                </span>
              </div>
            </section>

            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  skill: 'Listening',
                  band: finalReport.listeningBand,
                  topic: finalReport.listeningTitle,
                  href: '/listening',
                  cta: 'Buka Listening Studio',
                  color: 'text-skill-listening',
                },
                {
                  skill: 'Reading',
                  band: finalReport.readingBand,
                  topic: finalReport.readingTitle,
                  href: '/reading',
                  cta: 'Buka Reading Lab',
                  color: 'text-skill-reading',
                },
                {
                  skill: 'Writing Task 2',
                  band: finalReport.writingBand,
                  topic: finalReport.writingTopic,
                  href: `/writing/${finalReport.sessionIds.writingId}`,
                  cta: 'Lihat Detail Writing →',
                  color: 'text-skill-writing',
                },
                {
                  skill: 'Speaking Part 2',
                  band: finalReport.speakingBand,
                  topic: finalReport.speakingTopic,
                  href: `/result/${finalReport.sessionIds.speakingId}`,
                  cta: 'Lihat Detail Speaking →',
                  color: 'text-skill-speaking',
                },
              ].map((item) => (
                <div
                  key={item.skill}
                  className="paper flex flex-col justify-between gap-3 p-5"
                >
                  <div className="space-y-1">
                    <p className={`text-xs font-extrabold uppercase ${item.color}`}>
                      {item.skill}
                    </p>
                    <p className="text-3xl font-extrabold text-foreground tabular-nums">
                      {item.band.toFixed(1)}
                    </p>
                    <p className="line-clamp-2 text-xs text-muted-foreground">
                      {item.topic}
                    </p>
                  </div>
                  <Link
                    href={item.href}
                    className="no-print text-xs font-bold text-accent-strong hover:underline"
                  >
                    {item.cta}
                  </Link>
                </div>
              ))}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
