'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  RotateCcw,
  Square,
  Target,
  Volume2,
  XCircle,
} from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';
import { PLACEMENT_BANK } from '@/data/placement';
import { placementScoreToBand } from '@/lib/grading';
import {
  getStudyGoal,
  savePlacementResult,
  saveStudyGoal,
} from '@/lib/storage';
import { playSpeech } from '@/lib/ttsClient';
import { PlacementResult } from '@/types/ielts';

export default function PlacementPage() {
  const questions = PLACEMENT_BANK.questions;
  const ttsRef = useRef<{ stop: () => void } | null>(null);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [speakingAudio, setSpeakingAudio] = useState(false);
  const [goalApplied, setGoalApplied] = useState(false);

  const activeQ = questions[currentIdx];

  const stopAudio = () => {
    if (ttsRef.current) {
      ttsRef.current.stop();
      ttsRef.current = null;
    }
    setSpeakingAudio(false);
  };

  const playListeningExtract = (contextText: string) => {
    stopAudio();
    const cleanText = contextText.replace(/^[A-Z]+:\s*/i, '');
    ttsRef.current = playSpeech({
      text: cleanText,
      engine: 'gemini',
      voiceName: 'Kore',
      accent: 'en-GB',
      lang: 'en',
      rate: 0.96,
      onStart: () => setSpeakingAudio(true),
      onEnd: () => setSpeakingAudio(false),
    });
  };

  const result = useMemo<PlacementResult | null>(() => {
    if (!submitted) return null;
    const breakdown: PlacementResult['skillBreakdown'] = {
      reading: { correct: 0, total: 0 },
      listening: { correct: 0, total: 0 },
      writing: { correct: 0, total: 0 },
      speaking: { correct: 0, total: 0 },
    };
    let score = 0;
    for (const q of questions) {
      breakdown[q.skill].total += 1;
      if (answers[q.id] === q.answer) {
        score += 1;
        breakdown[q.skill].correct += 1;
      }
    }
    return {
      completedAt: new Date().toISOString(),
      score,
      total: questions.length,
      estimatedBand: placementScoreToBand(score, questions.length),
      skillBreakdown: breakdown,
    };
  }, [submitted, questions, answers]);

  const handleSelectOption = (questionId: string, optionId: string) => {
    if (submitted) return;
    setAnswers((prev) => ({ ...prev, [questionId]: optionId }));
  };

  const handleSubmit = () => {
    stopAudio();
    const breakdown: PlacementResult['skillBreakdown'] = {
      reading: { correct: 0, total: 0 },
      listening: { correct: 0, total: 0 },
      writing: { correct: 0, total: 0 },
      speaking: { correct: 0, total: 0 },
    };
    let score = 0;
    for (const q of questions) {
      breakdown[q.skill].total += 1;
      if (answers[q.id] === q.answer) {
        score += 1;
        breakdown[q.skill].correct += 1;
      }
    }
    const computed: PlacementResult = {
      completedAt: new Date().toISOString(),
      score,
      total: questions.length,
      estimatedBand: placementScoreToBand(score, questions.length),
      skillBreakdown: breakdown,
    };
    savePlacementResult(computed);
    setSubmitted(true);
  };

  const handleRestart = () => {
    stopAudio();
    setAnswers({});
    setCurrentIdx(0);
    setSubmitted(false);
    setGoalApplied(false);
  };

  const recommendedTargetBand = result
    ? Math.min(9.0, Math.max(6.0, Math.round((result.estimatedBand + 1.0) * 2) / 2))
    : 7.5;

  const handleApplyRecommendedGoal = () => {
    const current = getStudyGoal();
    saveStudyGoal({ ...current, targetBand: recommendedTargetBand });
    setGoalApplied(true);
  };

  const answeredCount = Object.keys(answers).length;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-card">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              onClick={stopAudio}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
              Dashboard
            </Link>
            <span className="hidden h-4 w-px bg-border sm:inline-block" />
            <span className="sticker">
              <Compass className="h-3 w-3" />
              Placement Mini Test
            </span>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        {!submitted ? (
          <>
            <section className="paper paper-ink space-y-3 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h1 className="display-sm text-foreground">{PLACEMENT_BANK.title}</h1>
                  <p className="text-xs text-muted-foreground">
                    {PLACEMENT_BANK.description}
                  </p>
                </div>
                <span className="rounded-lg border border-border bg-muted px-3 py-1 text-xs font-bold tabular-nums">
                  Soal {currentIdx + 1} / {questions.length}
                </span>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-border">
                <div
                  className="h-full rounded-full bg-accent-strong transition-all duration-300"
                  style={{ width: `${((currentIdx + 1) / questions.length) * 100}%` }}
                />
              </div>
            </section>

            {activeQ && (
              <section className="paper space-y-5 p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-md border border-border bg-muted px-2.5 py-0.5 text-[11px] font-bold uppercase text-foreground">
                    {activeQ.skill} • {activeQ.level}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    Terjawab: {answeredCount}/{questions.length}
                  </span>
                </div>

                {activeQ.context && (
                  <div className="rounded-xl border border-border bg-muted/55 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                        {activeQ.skill === 'listening'
                          ? 'Petikan Audio Listening'
                          : 'Kutipan Teks'}
                      </span>
                      {activeQ.skill === 'listening' && (
                        <button
                          type="button"
                          onClick={() =>
                            speakingAudio
                              ? stopAudio()
                              : playListeningExtract(activeQ.context!)
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-bold text-accent-strong hover:bg-muted"
                        >
                          {speakingAudio ? (
                            <>
                              <Square className="h-3.5 w-3.5 fill-current text-danger" />
                              Stop Audio
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3.5 w-3.5" />
                              Putar Audio Soal
                            </>
                          )}
                        </button>
                      )}
                    </div>
                    <p className="prose-reading text-sm text-foreground">
                      {activeQ.context}
                    </p>
                  </div>
                )}

                <h2 className="text-base font-bold text-foreground">
                  {activeQ.number}. {activeQ.prompt}
                </h2>

                <div className="space-y-2.5">
                  {activeQ.options.map((opt) => {
                    const selected = answers[activeQ.id] === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectOption(activeQ.id, opt.id)}
                        className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left text-sm transition ${
                          selected
                            ? 'border-foreground bg-accent/25 font-semibold text-foreground shadow-[2px_2px_0_0_var(--ink-shadow)]'
                            : 'border-border bg-card text-foreground hover:bg-muted/60'
                        }`}
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-extrabold ${
                            selected
                              ? 'border-foreground bg-accent text-accent-foreground'
                              : 'border-border bg-muted text-muted-foreground'
                          }`}
                        >
                          {opt.id}
                        </span>
                        <span className="leading-relaxed">{opt.text}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      stopAudio();
                      setCurrentIdx((i) => Math.max(0, i - 1));
                    }}
                    disabled={currentIdx === 0}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-40"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Sebelumnya
                  </button>

                  {currentIdx < questions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => {
                        stopAudio();
                        setCurrentIdx((i) => Math.min(questions.length - 1, i + 1));
                      }}
                      className="stamp-btn inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs"
                    >
                      Selanjutnya
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSubmit}
                      className="stamp-btn inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs"
                    >
                      Lihat Estimasi Level ({answeredCount}/{questions.length})
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </section>
            )}
          </>
        ) : (
          result && (
            <>
              <section className="paper paper-ink flex flex-col justify-between gap-6 p-6 sm:flex-row sm:items-center">
                <div className="space-y-2">
                  <span className="sticker">
                    <Award className="h-3 w-3" />
                    Hasil Placement Mini Test
                  </span>
                  <h1 className="display-sm text-foreground">
                    Skor {result.score} dari {result.total} Benar
                  </h1>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Ini estimasi awal cepat (bukan skor IELTS resmi). Gunakan sebagai patokan untuk menentukan target latihan Anda.
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleApplyRecommendedGoal}
                      disabled={goalApplied}
                      className="stamp-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs disabled:opacity-70"
                    >
                      <Target className="h-3.5 w-3.5" />
                      {goalApplied
                        ? `Target Band ${recommendedTargetBand.toFixed(1)} Diterapkan ✓`
                        : `Terapkan Rekomendasi Target Band ${recommendedTargetBand.toFixed(1)}`}
                    </button>
                    <button
                      type="button"
                      onClick={handleRestart}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-muted"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Ulangi Tes
                    </button>
                  </div>
                </div>

                <div className="flex flex-col items-center rounded-2xl border-2 border-foreground/75 bg-accent px-7 py-4 text-accent-foreground shadow-[3px_3px_0_0_var(--ink-shadow)]">
                  <span className="text-[11px] font-bold uppercase tracking-wider">
                    Estimasi Awal
                  </span>
                  <span className="mt-1 text-5xl font-extrabold tabular-nums">
                    {result.estimatedBand.toFixed(1)}
                  </span>
                </div>
              </section>

              <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {(['reading', 'listening', 'writing', 'speaking'] as const).map(
                  (sk) => (
                    <div key={sk} className="paper p-4 text-center">
                      <p className="text-[11px] font-bold uppercase text-muted-foreground">
                        {sk}
                      </p>
                      <p className="mt-1 text-2xl font-extrabold text-foreground tabular-nums">
                        {result.skillBreakdown[sk].correct}/
                        {result.skillBreakdown[sk].total}
                      </p>
                    </div>
                  )
                )}
              </section>

              <section className="space-y-3">
                <h2 className="display-sm text-foreground">Pembahasan Lengkap</h2>
                {questions.map((q) => {
                  const userAns = answers[q.id];
                  const isCorrect = userAns === q.answer;
                  return (
                    <div
                      key={q.id}
                      className={`paper space-y-2 p-5 ${
                        isCorrect ? 'border-accent-strong/50' : 'border-danger/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase text-muted-foreground">
                          Soal {q.number} • {q.skill}
                        </span>
                        {isCorrect ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-accent-strong">
                            <CheckCircle2 className="h-4 w-4" /> Benar ({q.answer})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-danger">
                            <XCircle className="h-4 w-4" /> Jawaban Anda:{' '}
                            {userAns ?? '-'} • Kunci: {q.answer}
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-bold text-foreground">{q.prompt}</p>
                      <p className="text-xs leading-relaxed text-foreground">
                        {q.explanation}
                      </p>
                      {q.evidence && (
                        <p className="rounded-lg bg-muted/60 px-3 py-1.5 text-[11px] italic text-muted-foreground">
                          Bukti: {q.evidence}
                        </p>
                      )}
                    </div>
                  );
                })}
              </section>
            </>
          )
        )}
      </main>
    </div>
  );
}
