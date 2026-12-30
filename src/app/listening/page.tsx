'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Award,
  Eye,
  EyeOff,
  Headphones,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  Square,
} from 'lucide-react';
import { AnswerMap, CambridgeQuestionList } from '@/components/CambridgeQuestionList';
import { ThemeToggle } from '@/components/ThemeToggle';
import type { ContentLevel, ListeningSet } from '@/data/ieltsContentTypes';
import { LISTENING_SETS } from '@/data/listening';
import { accuracyToBand, gradeQuestion } from '@/lib/grading';
import {
  CLOUD_SYNCED_EVENT,
  getListeningSessions,
  getLocalDateKey,
  getSavedApiKey,
  saveListeningSession,
} from '@/lib/storage';
import { playSpeech, TtsAccent, TtsEngine, TtsVoiceName } from '@/lib/ttsClient';
import { confirmLeaveIfActive, useSessionGuard } from '@/lib/useSessionGuard';
import { ListeningSession } from '@/types/ielts';

const SPEAKER_VOICES: TtsVoiceName[] = ['Kore', 'Fenrir', 'Aoede', 'Puck'];

export default function ListeningPage() {
  const ttsHandleRef = useRef<{ stop: () => void } | null>(null);
  const autoAdvanceRef = useRef<boolean>(false);

  const [sessions, setSessions] = useState<ListeningSession[]>([]);
  const [customSets, setCustomSets] = useState<ListeningSet[]>([]);
  const [genTopic, setGenTopic] = useState('');
  const [genPart, setGenPart] = useState<1 | 2 | 3 | 4>(1);
  const [genLevel, setGenLevel] = useState<ContentLevel>('medium');
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [partFilter, setPartFilter] = useState<'all' | 1 | 2 | 3 | 4>('all');
  const [activeSet, setActiveSet] = useState<ListeningSet | null>(null);

  const [voiceEngine, setVoiceEngine] = useState<TtsEngine>('gemini');
  const [accent, setAccent] = useState<TtsAccent>('en-GB');
  const [speechRate, setSpeechRate] = useState<number>(1.0);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentLineIdx, setCurrentLineIdx] = useState(0);
  const [showTranscript, setShowTranscript] = useState(false);

  const [answers, setAnswers] = useState<AnswerMap>({});
  const [submitted, setSubmitted] = useState(false);
  const startedAtRef = useRef<number | null>(null);
  const playLineAtRef = useRef<
    ((setObj: ListeningSet, lineIndex: number, continueAfter: boolean) => void) | null
  >(null);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setSessions(getListeningSessions());
    });
    const handleCloudSynced = () => setSessions(getListeningSessions());
    window.addEventListener(CLOUD_SYNCED_EVENT, handleCloudSynced);
    return () => {
      cancelled = true;
      window.removeEventListener(CLOUD_SYNCED_EVENT, handleCloudSynced);
      autoAdvanceRef.current = false;
      const prev = ttsHandleRef.current;
      ttsHandleRef.current = null;
      prev?.stop();
    };
  }, []);

  const stopPlayback = useCallback(() => {
    autoAdvanceRef.current = false;
    const prev = ttsHandleRef.current;
    ttsHandleRef.current = null;
    prev?.stop();
    setIsPlaying(false);
  }, []);

  const speakerVoiceMap = useMemo(() => {
    const map = new Map<string, TtsVoiceName>();
    if (!activeSet) return map;
    let idx = 0;
    for (const line of activeSet.script) {
      if (!map.has(line.speaker)) {
        map.set(line.speaker, SPEAKER_VOICES[idx % SPEAKER_VOICES.length]);
        idx++;
      }
    }
    return map;
  }, [activeSet]);

  const playLineAt = useCallback(
    (setObj: ListeningSet, lineIndex: number, continueAfter: boolean) => {
      if (lineIndex < 0 || lineIndex >= setObj.script.length) {
        stopPlayback();
        return;
      }

      const prev = ttsHandleRef.current;
      ttsHandleRef.current = null;
      prev?.stop();

      autoAdvanceRef.current = continueAfter;
      setCurrentLineIdx(lineIndex);
      setIsPlaying(true);

      const line = setObj.script[lineIndex];
      const assignedVoice = speakerVoiceMap.get(line.speaker) ?? 'Kore';

      ttsHandleRef.current = playSpeech({
        text: line.text,
        engine: voiceEngine,
        voiceName: assignedVoice,
        accent,
        lang: 'en',
        rate: speechRate,
        onEnd: (wasStopped) => {
          if (
            !wasStopped &&
            autoAdvanceRef.current &&
            lineIndex + 1 < setObj.script.length
          ) {
            playLineAtRef.current?.(setObj, lineIndex + 1, true);
          } else if (!wasStopped) {
            autoAdvanceRef.current = false;
            setIsPlaying(false);
          }
        },
      });
    },
    [accent, speakerVoiceMap, speechRate, stopPlayback, voiceEngine]
  );

  useEffect(() => {
    playLineAtRef.current = playLineAt;
  }, [playLineAt]);

  const answeredCount = useMemo(() => {
    if (!activeSet) return 0;
    return activeSet.questions.filter((q) => {
      const a = answers[q.id];
      return Array.isArray(a) ? a.length > 0 : Boolean(a && a.trim());
    }).length;
  }, [activeSet, answers]);

  const hasActiveExam = Boolean(
    activeSet && !submitted && (isPlaying || answeredCount > 0)
  );
  useSessionGuard(hasActiveExam);

  const bestBandBySet = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sessions) {
      const prev = map.get(s.setId) ?? 0;
      if (s.evaluation.overallBand > prev) map.set(s.setId, s.evaluation.overallBand);
    }
    return map;
  }, [sessions]);

  const allSets = useMemo(
    () => [...customSets, ...LISTENING_SETS],
    [customSets]
  );

  const filteredSets = useMemo(() => {
    if (partFilter === 'all') return allSets;
    return allSets.filter((s) => s.part === partFilter);
  }, [allSets, partFilter]);

  const handleGenerateSet = async () => {
    if (generating) return;
    setGenerating(true);
    setGenError(null);
    try {
      const apiKey = getSavedApiKey();
      const res = await fetch('/api/listening/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { 'x-gemini-api-key': apiKey } : {}),
        },
        body: JSON.stringify({
          part: genPart,
          level: genLevel,
          topic: genTopic.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        set?: ListeningSet;
        error?: string;
      };
      if (!res.ok || !data.set) {
        throw new Error(data.error ?? 'Gagal membuat paket soal Listening baru.');
      }
      setCustomSets((prev) => [data.set!, ...prev]);
      setGenTopic('');
      startSet(data.set);
    } catch (err) {
      setGenError(
        err instanceof Error
          ? err.message
          : 'Gagal menghubungi Gemini AI. Pastikan API Key BYOK aktif.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const startSet = (setObj: ListeningSet) => {
    stopPlayback();
    setActiveSet(setObj);
    setAnswers({});
    setSubmitted(false);
    setCurrentLineIdx(0);
    setShowTranscript(false);
  };

  useEffect(() => {
    if (activeSet && !submitted) {
      startedAtRef.current = Date.now();
    }
  }, [activeSet, submitted]);

  const handleBackToLibrary = () => {
    if (!confirmLeaveIfActive(hasActiveExam)) return;
    stopPlayback();
    setActiveSet(null);
  };

  const handleSubmit = () => {
    if (!activeSet) return;
    stopPlayback();
    setSubmitted(true);
    setShowTranscript(true);

    let correctCount = 0;
    for (const q of activeSet.questions) {
      if (gradeQuestion(q, answers[q.id]).correct) correctCount++;
    }
    const band = accuracyToBand(correctCount, activeSet.questions.length);
    const spentSeconds = startedAtRef.current
      ? Math.max(10, Math.round((Date.now() - startedAtRef.current) / 1000))
      : activeSet.minutes * 60;

    const record: ListeningSession = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      dateKey: getLocalDateKey(),
      setId: activeSet.id,
      title: activeSet.title,
      part: activeSet.part,
      level: activeSet.level,
      topic: activeSet.topic,
      accent,
      durationSeconds: spentSeconds,
      totalQuestions: activeSet.questions.length,
      correctCount,
      evaluation: { overallBand: band },
    };

    saveListeningSession(record);
    setSessions(getListeningSessions());
  };

  const scoreSummary = useMemo(() => {
    if (!activeSet || !submitted) return null;
    let correct = 0;
    for (const q of activeSet.questions) {
      if (gradeQuestion(q, answers[q.id]).correct) correct++;
    }
    const total = activeSet.questions.length;
    return { correct, total, band: accuracyToBand(correct, total) };
  }, [activeSet, submitted, answers]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            {activeSet ? (
              <button
                type="button"
                onClick={handleBackToLibrary}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-4 w-4" />
                Daftar Audio Set
              </button>
            ) : (
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-4 w-4" />
                Dashboard
              </Link>
            )}
            <span className="hidden h-4 w-px bg-border sm:inline-block" />
            <span className="sticker">
              <Headphones className="h-3 w-3" />
              Listening Lab • 8 Set TTS
            </span>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {!activeSet ? (
          <>
            <section className="paper paper-ink flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
              <div className="space-y-1.5">
                <h1 className="display-sm text-foreground">
                  IELTS Listening Studio (Multi-Speaker TTS)
                </h1>
                <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">
                  Latihan 8 audio script Part 1–Part 4 dibacakan otomatis dengan suara natural bergantian antar pembicara (pilihan aksen British, Australian, atau American).
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {(['all', 1, 2, 3, 4] as const).map((p) => (
                  <button
                    key={String(p)}
                    type="button"
                    onClick={() => setPartFilter(p)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                      partFilter === p
                        ? 'border-foreground bg-accent text-accent-foreground'
                        : 'border-border bg-card text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {p === 'all' ? 'Semua Part' : `Part ${p}`}
                  </button>
                ))}
              </div>
            </section>

            {/* AI Listening Set Generator */}
            <section className="paper space-y-3 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-accent-strong" />
                  <h2 className="text-sm font-extrabold text-foreground">
                    Buat Paket Listening Baru (AI)
                  </h2>
                </div>
                <span className="rounded-md border border-border bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
                  Multi-Speaker TTS • 6 soal Cambridge • butuh API Key BYOK
                </span>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={genTopic}
                  onChange={(e) => setGenTopic(e.target.value)}
                  placeholder="Topik opsional (misal: Museum Booking, Campus Tour, Marine Biology)..."
                  disabled={generating}
                  className="flex-1 rounded-xl border border-input bg-background px-3.5 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none disabled:opacity-60"
                />
                <select
                  value={genPart}
                  onChange={(e) => setGenPart(Number(e.target.value) as 1 | 2 | 3 | 4)}
                  disabled={generating}
                  aria-label="Pilih Part Listening"
                  className="rounded-xl border border-input bg-background px-3 py-2 text-xs font-semibold text-foreground focus:border-ring focus:outline-none disabled:opacity-60"
                >
                  <option value={1}>Part 1 (Dialog Harian)</option>
                  <option value={2}>Part 2 (Monolog Umum)</option>
                  <option value={3}>Part 3 (Diskusi Kampus)</option>
                  <option value={4}>Part 4 (Kuliah Akademik)</option>
                </select>
                <select
                  value={genLevel}
                  onChange={(e) => setGenLevel(e.target.value as ContentLevel)}
                  disabled={generating}
                  aria-label="Pilih level kesulitan Listening"
                  className="rounded-xl border border-input bg-background px-3 py-2 text-xs font-semibold text-foreground focus:border-ring focus:outline-none disabled:opacity-60"
                >
                  <option value="easy">Easy (Band 6.0)</option>
                  <option value="medium">Medium (Band 7.0)</option>
                  <option value="hard">Hard (Band 8.0)</option>
                </select>
                <button
                  type="button"
                  onClick={() => void handleGenerateSet()}
                  disabled={generating}
                  className="stamp-btn inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs disabled:opacity-60"
                >
                  {generating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  {generating ? 'Membuat Audio Set...' : 'Buat Paket (AI)'}
                </button>
              </div>
              {genError && (
                <p className="rounded-xl border border-danger/40 bg-danger/10 px-3.5 py-2 text-xs font-medium text-danger">
                  {genError}
                </p>
              )}
            </section>

            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredSets.map((s) => {
                const best = bestBandBySet.get(s.id);
                const isAiCustom = s.id.startsWith('ai-listen-');
                return (
                  <div
                    key={s.id}
                    className="paper flex flex-col justify-between gap-4 p-5 transition hover:-translate-y-0.5"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md border border-border bg-muted px-2 py-0.5 text-[10px] font-bold uppercase text-skill-listening">
                            Part {s.part} • {s.level}
                          </span>
                          {isAiCustom && (
                            <span className="rounded-md border border-accent-strong/50 bg-accent/25 px-1.5 py-0.5 text-[10px] font-extrabold text-foreground">
                              AI Custom
                            </span>
                          )}
                        </div>
                        {best ? (
                          <span className="rounded-md bg-accent px-2 py-0.5 text-[11px] font-extrabold text-accent-foreground tabular-nums">
                            Best Band {best.toFixed(1)}
                          </span>
                        ) : (
                          <span className="text-[11px] font-semibold text-muted-foreground tabular-nums">
                            Target {s.bandTarget.toFixed(1)}
                          </span>
                        )}
                      </div>
                      <h2 className="text-base font-bold text-foreground">{s.title}</h2>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        Topik: {s.topic} • {s.script.length} dialog •{' '}
                        {s.questions.length} soal
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => startSet(s)}
                      className="stamp-btn inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs"
                    >
                      <Headphones className="h-3.5 w-3.5" />
                      {best ? 'Latih Ulang Audio' : 'Buka Studio Audio'}
                    </button>
                  </div>
                );
              })}
            </section>
          </>
        ) : (
          <>
            {scoreSummary && (
              <section className="paper paper-ink flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <span className="sticker">
                    <Award className="h-3 w-3" />
                    Hasil Listening Selesai
                  </span>
                  <h2 className="display-sm text-foreground">
                    Skor {scoreSummary.correct} / {scoreSummary.total} Benar
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Transkrip lengkap terbuka di sebelah kiri — klik baris mana saja untuk mendengarkan ulang bagian tersebut.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex flex-col items-center rounded-2xl border-2 border-foreground/75 bg-accent px-6 py-3 text-accent-foreground shadow-[3px_3px_0_0_var(--ink-shadow)]">
                    <span className="text-[10px] font-bold uppercase">Est. Band</span>
                    <span className="text-4xl font-extrabold tabular-nums">
                      {scoreSummary.band.toFixed(1)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => startSet(activeSet)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs font-bold hover:bg-muted"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Ulangi
                  </button>
                </div>
              </section>
            )}

            <div className="grid gap-6 lg:grid-cols-12">
              {/* Left Audio Studio & Transcript */}
              <div className="space-y-4 lg:col-span-5">
                <section className="paper paper-ink space-y-4 p-5 lg:sticky lg:top-20">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-skill-listening">
                      Part {activeSet.part} • {activeSet.topic}
                    </span>
                    <h1 className="display-sm text-foreground">{activeSet.title}</h1>
                  </div>

                  {/* Audio Settings */}
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <label className="space-y-1">
                      <span className="text-[10px] font-semibold text-muted-foreground">
                        Suara
                      </span>
                      <select
                        value={voiceEngine}
                        disabled={isPlaying}
                        onChange={(e) => setVoiceEngine(e.target.value as TtsEngine)}
                        className="w-full rounded-lg border border-input bg-background px-2 py-1.5 text-xs font-semibold text-foreground"
                      >
                        <option value="gemini">Gemini Natural</option>
                        <option value="browser">Browser TTS</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] font-semibold text-muted-foreground">
                        Aksen
                      </span>
                      <select
                        value={accent}
                        disabled={isPlaying}
                        onChange={(e) => setAccent(e.target.value as TtsAccent)}
                        className="w-full rounded-lg border border-input bg-background px-2 py-1.5 text-xs font-semibold text-foreground"
                      >
                        <option value="en-GB">British (UK)</option>
                        <option value="en-AU">Australian (AU)</option>
                        <option value="en-US">American (US)</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] font-semibold text-muted-foreground">
                        Speed
                      </span>
                      <select
                        value={speechRate}
                        disabled={isPlaying}
                        onChange={(e) => setSpeechRate(Number(e.target.value))}
                        className="w-full rounded-lg border border-input bg-background px-2 py-1.5 text-xs font-semibold text-foreground"
                      >
                        <option value={0.85}>0.85x</option>
                        <option value={1.0}>1.0x</option>
                        <option value={1.15}>1.15x</option>
                      </select>
                    </label>
                  </div>

                  {/* Player Progress & Controls */}
                  <div className="rounded-xl border border-border bg-muted/60 p-4 space-y-3">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="font-bold text-foreground">
                        {activeSet.script[currentLineIdx]?.speaker ?? 'AUDIO'}
                        {activeSet.script[currentLineIdx]?.marker
                          ? ` (${activeSet.script[currentLineIdx].marker})`
                          : ''}
                      </span>
                      <span className="text-muted-foreground">
                        Baris {currentLineIdx + 1} / {activeSet.script.length}
                      </span>
                    </div>

                    <div className="h-2 w-full overflow-hidden rounded-full bg-border">
                      <div
                        className="h-full rounded-full bg-skill-listening transition-all duration-300"
                        style={{
                          width: `${
                            ((currentLineIdx + 1) / activeSet.script.length) * 100
                          }%`,
                        }}
                      />
                    </div>

                    <div className="flex items-center justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          playLineAt(activeSet, Math.max(0, currentLineIdx - 1), isPlaying)
                        }
                        disabled={currentLineIdx === 0}
                        className="rounded-xl border border-border bg-card p-2.5 text-foreground hover:bg-muted disabled:opacity-40"
                        title="Kalimat Sebelumnya"
                      >
                        <SkipBack className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (isPlaying) {
                            stopPlayback();
                          } else {
                            playLineAt(activeSet, currentLineIdx, true);
                          }
                        }}
                        className="stamp-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs"
                      >
                        {isPlaying ? (
                          <>
                            <Pause className="h-4 w-4" />
                            Jeda Audio
                          </>
                        ) : (
                          <>
                            <Play className="h-4 w-4 fill-current" />
                            {currentLineIdx > 0 ? 'Lanjutkan Audio' : 'Putar Audio'}
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          stopPlayback();
                          setCurrentLineIdx(0);
                        }}
                        className="rounded-xl border border-border bg-card p-2.5 text-foreground hover:bg-muted"
                        title="Reset ke Awal"
                      >
                        <Square className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          playLineAt(
                            activeSet,
                            Math.min(activeSet.script.length - 1, currentLineIdx + 1),
                            isPlaying
                          )
                        }
                        disabled={currentLineIdx >= activeSet.script.length - 1}
                        className="rounded-xl border border-border bg-card p-2.5 text-foreground hover:bg-muted disabled:opacity-40"
                        title="Kalimat Berikutnya"
                      >
                        <SkipForward className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Transcript Toggle */}
                  <button
                    type="button"
                    onClick={() => setShowTranscript((v) => !v)}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted"
                  >
                    {showTranscript ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" /> Sembunyikan Transkrip
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" /> Buka Transkrip (Mode Latihan)
                      </>
                    )}
                  </button>

                  {showTranscript && (
                    <div className="max-h-72 space-y-2 overflow-y-auto rounded-xl border border-border bg-background p-3 text-xs">
                      {activeSet.script.map((line, idx) => {
                        const active = idx === currentLineIdx;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => playLineAt(activeSet, idx, true)}
                            className={`block w-full rounded-lg p-2 text-left transition ${
                              active
                                ? 'border border-skill-listening bg-accent/25 font-semibold text-foreground'
                                : 'hover:bg-muted'
                            }`}
                          >
                            <span className="font-bold text-skill-listening">
                              {line.speaker}
                              {line.marker ? ` [${line.marker}]` : ''}:
                            </span>{' '}
                            <span className="text-foreground">{line.text}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>

              {/* Right Questions Column */}
              <div className="space-y-4 lg:col-span-7">
                <div className="flex items-center justify-between">
                  <h2 className="display-sm text-foreground">
                    Lembar Soal ({activeSet.questions.length} Soal)
                  </h2>
                  <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                    Terjawab: {answeredCount}/{activeSet.questions.length}
                  </span>
                </div>

                <CambridgeQuestionList
                  questions={activeSet.questions}
                  answers={answers}
                  onChange={(qId, val) =>
                    setAnswers((prev) => ({ ...prev, [qId]: val }))
                  }
                  submitted={submitted}
                />

                {!submitted && (
                  <button
                    type="button"
                    onClick={handleSubmit}
                    className="stamp-btn w-full rounded-xl px-5 py-3 text-sm"
                  >
                    Periksa Jawaban &amp; Buka Transkrip ({answeredCount}/
                    {activeSet.questions.length})
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
