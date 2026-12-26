'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Award,
  BookmarkPlus,
  BookOpen,
  Check,
  Clock,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { AnswerMap, CambridgeQuestionList } from '@/components/CambridgeQuestionList';
import { ThemeToggle } from '@/components/ThemeToggle';
import type { ReadingPassage } from '@/data/ieltsContentTypes';
import { READING_PASSAGES } from '@/data/reading';
import { ALL_STARTER_WORDS } from '@/data/vocab';
import { accuracyToBand, gradeQuestion } from '@/lib/grading';
import {
  CLOUD_SYNCED_EVENT,
  getLocalDateKey,
  getReadingSessions,
  getSavedApiKey,
  saveReadingSession,
  saveVocabCard,
} from '@/lib/storage';
import { playSpeech } from '@/lib/ttsClient';
import { confirmLeaveIfActive, useSessionGuard } from '@/lib/useSessionGuard';
import { ReadingSession } from '@/types/ielts';

interface WordLookupState {
  rawWord: string;
  sentence: string;
  loading: boolean;
  error?: string;
  phonetic?: string;
  partOfSpeech?: string;
  meaningId?: string;
  contextExplanationId?: string;
  bandExample?: string;
  saved?: boolean;
}

const LEVEL_FILTERS: { id: 'all' | 'easy' | 'medium' | 'hard'; label: string }[] = [
  { id: 'all', label: 'Semua Level' },
  { id: 'easy', label: 'Easy (Band 5.5–6.0)' },
  { id: 'medium', label: 'Medium (Band 6.5–7.0)' },
  { id: 'hard', label: 'Hard (Band 7.5+)' },
];

export default function ReadingPage() {
  const [sessions, setSessions] = useState<ReadingSession[]>([]);
  const [levelFilter, setLevelFilter] = useState<'all' | 'easy' | 'medium' | 'hard'>(
    'all'
  );
  const [activePassage, setActivePassage] = useState<ReadingPassage | null>(null);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [submitted, setSubmitted] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(20 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [wordLookup, setWordLookup] = useState<WordLookupState | null>(null);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setSessions(getReadingSessions());
    });
    const handleCloudSynced = () => setSessions(getReadingSessions());
    window.addEventListener(CLOUD_SYNCED_EVENT, handleCloudSynced);
    return () => {
      cancelled = true;
      window.removeEventListener(CLOUD_SYNCED_EVENT, handleCloudSynced);
    };
  }, []);

  useEffect(() => {
    if (!timerRunning || !activePassage || submitted) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning, activePassage, submitted]);

  const answeredCount = useMemo(() => {
    if (!activePassage) return 0;
    return activePassage.questions.filter((q) => {
      const a = answers[q.id];
      return Array.isArray(a) ? a.length > 0 : Boolean(a && a.trim());
    }).length;
  }, [activePassage, answers]);

  const hasActiveExam = Boolean(activePassage && !submitted && answeredCount > 0);
  useSessionGuard(hasActiveExam);

  const filteredPassages = useMemo(() => {
    if (levelFilter === 'all') return READING_PASSAGES;
    return READING_PASSAGES.filter((p) => p.level === levelFilter);
  }, [levelFilter]);

  const bestBandByPassage = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sessions) {
      const prev = map.get(s.passageId) ?? 0;
      if (s.evaluation.overallBand > prev) map.set(s.passageId, s.evaluation.overallBand);
    }
    return map;
  }, [sessions]);

  const startPassage = (passage: ReadingPassage) => {
    setActivePassage(passage);
    setAnswers({});
    setSubmitted(false);
    setSecondsLeft(passage.minutes * 60);
    setTimerRunning(true);
    setWordLookup(null);
  };

  const handleBackToLibrary = () => {
    if (!confirmLeaveIfActive(hasActiveExam)) return;
    setActivePassage(null);
    setTimerRunning(false);
    setWordLookup(null);
  };

  const handleSubmitExam = () => {
    if (!activePassage) return;
    setTimerRunning(false);
    setSubmitted(true);

    let correctCount = 0;
    for (const q of activePassage.questions) {
      if (gradeQuestion(q, answers[q.id]).correct) {
        correctCount++;
      }
    }
    const band = accuracyToBand(correctCount, activePassage.questions.length);
    const spentSeconds = Math.max(
      10,
      activePassage.minutes * 60 - secondsLeft
    );

    const record: ReadingSession = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      dateKey: getLocalDateKey(),
      passageId: activePassage.id,
      title: activePassage.title,
      level: activePassage.level,
      topic: activePassage.topic,
      durationSeconds: spentSeconds,
      totalQuestions: activePassage.questions.length,
      correctCount,
      evaluation: { overallBand: band },
    };

    saveReadingSession(record);
    setSessions(getReadingSessions());
  };

  const examScoreSummary = useMemo(() => {
    if (!activePassage || !submitted) return null;
    let correct = 0;
    for (const q of activePassage.questions) {
      if (gradeQuestion(q, answers[q.id]).correct) correct++;
    }
    const total = activePassage.questions.length;
    return {
      correct,
      total,
      band: accuracyToBand(correct, total),
    };
  }, [activePassage, submitted, answers]);

  const handleWordClick = async (rawToken: string, paragraphText: string) => {
    const clean = rawToken.replace(/[^a-zA-Z'-]/g, '').trim();
    if (!clean || clean.length < 2) return;

    const sentenceMatch =
      paragraphText
        .split(/(?<=[.!?])\s+/)
        .find((s) => s.toLowerCase().includes(clean.toLowerCase())) ?? paragraphText;

    const starterMatch = ALL_STARTER_WORDS.find(
      (w) => w.word.toLowerCase() === clean.toLowerCase()
    );

    if (starterMatch) {
      setWordLookup({
        rawWord: starterMatch.word,
        sentence: sentenceMatch,
        loading: false,
        partOfSpeech: starterMatch.partOfSpeech,
        meaningId: starterMatch.meaningId,
        contextExplanationId: starterMatch.definitionEn,
        bandExample: starterMatch.exampleSentence,
      });
      return;
    }

    setWordLookup({
      rawWord: clean,
      sentence: sentenceMatch,
      loading: true,
    });

    try {
      const apiKey = getSavedApiKey();
      const res = await fetch('/api/reading/define', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { 'x-gemini-api-key': apiKey } : {}),
        },
        body: JSON.stringify({ word: clean, sentence: sentenceMatch }),
      });

      const data = (await res.json()) as {
        definition?: {
          word: string;
          phonetic: string;
          partOfSpeech: string;
          meaningId: string;
          contextExplanationId: string;
          bandExample: string;
        };
        error?: string;
      };

      if (!res.ok || !data.definition) {
        throw new Error(data.error ?? 'Gagal mencari arti kata.');
      }

      setWordLookup({
        rawWord: data.definition.word,
        sentence: sentenceMatch,
        loading: false,
        phonetic: data.definition.phonetic,
        partOfSpeech: data.definition.partOfSpeech,
        meaningId: data.definition.meaningId,
        contextExplanationId: data.definition.contextExplanationId,
        bandExample: data.definition.bandExample,
      });
    } catch (err) {
      setWordLookup({
        rawWord: clean,
        sentence: sentenceMatch,
        loading: false,
        error:
          err instanceof Error
            ? err.message
            : 'Aktifkan API Key BYOK untuk definisi kata AI.',
      });
    }
  };

  const handleSaveLookupToVocab = () => {
    if (!wordLookup || !wordLookup.meaningId) return;
    saveVocabCard({
      kind: 'vocab',
      term: wordLookup.rawWord,
      phonetic: wordLookup.phonetic,
      noteId: `${wordLookup.meaningId}${
        wordLookup.contextExplanationId
          ? ` — ${wordLookup.contextExplanationId}`
          : ''
      }`,
      source: 'reading',
    });
    setWordLookup((prev) => (prev ? { ...prev, saved: true } : null));
  };

  const formatTimer = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            {activePassage ? (
              <button
                type="button"
                onClick={handleBackToLibrary}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-4 w-4" />
                Daftar Passage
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
              <BookOpen className="h-3 w-3" />
              Reading Lab • 8 Passage
            </span>
          </div>

          <div className="flex items-center gap-2">
            {activePassage && !submitted && (
              <div className="flex items-center gap-2 rounded-xl border border-border bg-muted px-3 py-1.5 text-xs tabular-nums">
                <Clock className="h-3.5 w-3.5 text-skill-reading" />
                <span className="font-extrabold">{formatTimer(secondsLeft)}</span>
                <button
                  type="button"
                  onClick={() => setTimerRunning((r) => !r)}
                  className="rounded p-0.5 hover:bg-card"
                  title={timerRunning ? 'Jeda Timer' : 'Lanjut Timer'}
                >
                  {timerRunning ? (
                    <Pause className="h-3.5 w-3.5" />
                  ) : (
                    <Play className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {!activePassage ? (
          <>
            <section className="paper paper-ink flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
              <div className="space-y-1.5">
                <h1 className="display-sm text-foreground">
                  IELTS Academic Reading Lab
                </h1>
                <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">
                  Latih kemampuan <em>skimming</em>, <em>scanning</em>, dan True/False/Not Given dengan 8 bacaan standar Cambridge. Klik kata Inggris mana saja saat membaca untuk cek arti AI dan simpan ke Vocab Deck.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {LEVEL_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setLevelFilter(f.id)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                      levelFilter === f.id
                        ? 'border-foreground bg-accent text-accent-foreground'
                        : 'border-border bg-card text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </section>

            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredPassages.map((p) => {
                const best = bestBandByPassage.get(p.id);
                return (
                  <div
                    key={p.id}
                    className="paper flex flex-col justify-between gap-4 p-5 transition hover:-translate-y-0.5"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-md border border-border bg-muted px-2 py-0.5 text-[10px] font-bold uppercase text-foreground">
                          {p.level} • {p.topic}
                        </span>
                        {best ? (
                          <span className="rounded-md bg-accent px-2 py-0.5 text-[11px] font-extrabold text-accent-foreground tabular-nums">
                            Best Band {best.toFixed(1)}
                          </span>
                        ) : (
                          <span className="text-[11px] font-semibold text-muted-foreground tabular-nums">
                            Target {p.bandTarget.toFixed(1)}
                          </span>
                        )}
                      </div>
                      <h2 className="text-base font-bold text-foreground">
                        {p.title}
                      </h2>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {p.paragraphs.length} paragraf • {p.questions.length} soal •{' '}
                        {p.minutes} menit
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => startPassage(p)}
                      className="stamp-btn inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      {best ? 'Latih Ulang Passage' : 'Mulai Bacaan Ini'}
                    </button>
                  </div>
                );
              })}
            </section>
          </>
        ) : (
          <>
            {examScoreSummary && (
              <section className="paper paper-ink flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <span className="sticker">
                    <Award className="h-3 w-3" />
                    Hasil Reading Selesai
                  </span>
                  <h2 className="display-sm text-foreground">
                    Skor {examScoreSummary.correct} / {examScoreSummary.total} Benar
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Sesi tercatat di Heatmap &amp; Streak harian Anda. Gulir soal untuk melihat kutipan bukti paragraf!
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex flex-col items-center rounded-2xl border-2 border-foreground/75 bg-accent px-6 py-3 text-accent-foreground shadow-[3px_3px_0_0_var(--ink-shadow)]">
                    <span className="text-[10px] font-bold uppercase">Est. Band</span>
                    <span className="text-4xl font-extrabold tabular-nums">
                      {examScoreSummary.band.toFixed(1)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => startPassage(activePassage)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs font-bold hover:bg-muted"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Ulangi
                  </button>
                </div>
              </section>
            )}

            <div className="grid gap-6 lg:grid-cols-12">
              {/* Left Passage Reader */}
              <div className="space-y-4 lg:col-span-6">
                <div className="flex items-center justify-between rounded-xl border border-border bg-muted/60 px-3.5 py-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-accent-strong" />
                    Tip: Klik kata Inggris mana saja untuk kamus instan &amp; simpan ke Vocab.
                  </span>
                </div>

                {wordLookup && (
                  <div className="paper paper-ink space-y-2.5 bg-card p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-extrabold text-foreground">
                          {wordLookup.rawWord}
                        </span>
                        {wordLookup.phonetic && (
                          <span className="text-xs font-mono text-muted-foreground">
                            {wordLookup.phonetic}
                          </span>
                        )}
                        {wordLookup.partOfSpeech && (
                          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">
                            {wordLookup.partOfSpeech}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            playSpeech({
                              text: wordLookup.rawWord,
                              engine: 'browser',
                              lang: 'en',
                              accent: 'en-GB',
                            })
                          }
                          className="rounded-lg border border-border p-1 text-accent-strong hover:bg-muted"
                          title="Dengar pelafalan"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setWordLookup(null)}
                        className="rounded p-1 text-muted-foreground hover:bg-muted"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    {wordLookup.loading ? (
                      <div className="flex items-center gap-2 py-2 text-xs text-muted-foreground">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-strong" />
                        Mencari arti kontekstual dengan Gemini AI...
                      </div>
                    ) : wordLookup.error ? (
                      <p className="text-xs text-danger">{wordLookup.error}</p>
                    ) : (
                      <>
                        <p className="text-sm font-bold text-accent-strong">
                          {wordLookup.meaningId}
                        </p>
                        {wordLookup.contextExplanationId && (
                          <p className="text-xs leading-relaxed text-foreground">
                            {wordLookup.contextExplanationId}
                          </p>
                        )}
                        {wordLookup.bandExample && (
                          <p className="rounded-lg bg-muted/55 px-3 py-1.5 text-[11px] italic text-muted-foreground">
                            &ldquo;{wordLookup.bandExample}&rdquo;
                          </p>
                        )}
                        <button
                          type="button"
                          onClick={handleSaveLookupToVocab}
                          disabled={wordLookup.saved}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-accent/25 px-3 py-1.5 text-xs font-bold text-foreground hover:brightness-95 disabled:opacity-70"
                        >
                          {wordLookup.saved ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-accent-strong" />
                              Tersimpan di Vocab Deck ✓
                            </>
                          ) : (
                            <>
                              <BookmarkPlus className="h-3.5 w-3.5 text-accent-strong" />
                              Simpan ke Vocab Deck
                            </>
                          )}
                        </button>
                      </>
                    )}
                  </div>
                )}

                <article className="paper paper-ink max-h-[75vh] space-y-5 overflow-y-auto p-6">
                  <div className="space-y-1 border-b border-border pb-3">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-skill-reading">
                      {activePassage.level} • {activePassage.topic}
                    </span>
                    <h1 className="display-sm text-foreground">
                      {activePassage.title}
                    </h1>
                  </div>

                  <div className="prose-reading space-y-4 text-[15px] text-foreground">
                    {activePassage.paragraphs.map((para) => (
                      <div key={para.label} className="flex gap-3">
                        <span className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-border bg-muted font-sans text-xs font-extrabold text-foreground">
                          {para.label}
                        </span>
                        <p className="leading-relaxed">
                          {para.text.split(/(\s+)/).map((tok, idx) =>
                            /^\s+$/.test(tok) ? (
                              <span key={idx}>{tok}</span>
                            ) : (
                              <span
                                key={idx}
                                onClick={() => void handleWordClick(tok, para.text)}
                                className="cursor-pointer rounded px-0.5 transition hover:bg-accent/55 hover:text-accent-foreground"
                              >
                                {tok}
                              </span>
                            )
                          )}
                        </p>
                      </div>
                    ))}
                  </div>
                </article>
              </div>

              {/* Right Questions Column */}
              <div className="space-y-4 lg:col-span-6">
                <div className="flex items-center justify-between">
                  <h2 className="display-sm text-foreground">
                    Pertanyaan ({activePassage.questions.length} Soal)
                  </h2>
                  <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                    Terjawab: {answeredCount}/{activePassage.questions.length}
                  </span>
                </div>

                <CambridgeQuestionList
                  questions={activePassage.questions}
                  answers={answers}
                  onChange={(qId, val) =>
                    setAnswers((prev) => ({ ...prev, [qId]: val }))
                  }
                  submitted={submitted}
                />

                {!submitted && (
                  <button
                    type="button"
                    onClick={handleSubmitExam}
                    className="stamp-btn w-full rounded-xl px-5 py-3 text-sm"
                  >
                    Periksa Jawaban &amp; Hitung Band ({answeredCount}/
                    {activePassage.questions.length})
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
