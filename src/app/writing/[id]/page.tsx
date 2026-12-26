'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import gsap from 'gsap';
import {
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  Check,
  CheckCircle2,
  FileText,
  Lightbulb,
  Printer,
  Sparkles,
  Target,
} from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';
import { CLOUD_SYNCED_EVENT, getWritingSessionById, saveVocabCard } from '@/lib/storage';
import { WritingSession } from '@/types/ielts';

function WritingResultContent() {
  const params = useParams<{ id: string }>();
  const pageRef = useRef<HTMLDivElement>(null);
  const scoreRef = useRef<HTMLSpanElement>(null);
  const [session, setSession] = useState<WritingSession | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [savedUpgrades, setSavedUpgrades] = useState<Record<number, boolean>>({});

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      if (params?.id) {
        setSession(getWritingSessionById(params.id));
      }
      setLoaded(true);
    });
    const handleCloudSynced = () => {
      if (params?.id) setSession(getWritingSessionById(params.id));
    };
    window.addEventListener(CLOUD_SYNCED_EVENT, handleCloudSynced);
    return () => {
      cancelled = true;
      window.removeEventListener(CLOUD_SYNCED_EVENT, handleCloudSynced);
    };
  }, [params?.id]);

  useEffect(() => {
    if (!session) return;

    const ctx = gsap.context(() => {
      const counter = { val: 0 };
      gsap.to(counter, {
        val: session.evaluation.overallBand,
        duration: 1.1,
        ease: 'power2.out',
        onUpdate: () => {
          if (scoreRef.current) {
            scoreRef.current.textContent = counter.val.toFixed(1);
          }
        },
      });

      gsap.from('.w-result-block', {
        y: 18,
        opacity: 0,
        duration: 0.45,
        stagger: 0.07,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }, pageRef);

    return () => ctx.revert();
  }, [session]);

  if (!loaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
        Memuat hasil evaluasi Writing...
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center text-foreground">
        <p className="text-base font-semibold">Data sesi Writing tidak ditemukan.</p>
        <Link href="/" className="stamp-btn rounded-xl px-4 py-2 text-xs">
          Kembali ke Dashboard
        </Link>
      </div>
    );
  }

  const { evaluation } = session;
  const criteriaList = [
    {
      key: session.taskType === 'task1' ? 'Task Achievement' : 'Task Response',
      data: evaluation.criteria.taskAchievement,
    },
    { key: 'Coherence & Cohesion', data: evaluation.criteria.coherenceCohesion },
    { key: 'Lexical Resource', data: evaluation.criteria.lexicalResource },
    { key: 'Grammatical Range & Accuracy', data: evaluation.criteria.grammaticalRange },
  ];

  return (
    <div ref={pageRef} className="min-h-screen bg-background text-foreground">
      <header className="no-print sticky top-0 z-30 border-b border-border bg-card">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Dashboard
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted"
            >
              <Printer className="h-3.5 w-3.5" />
              Unduh Rapor PDF
            </button>
            <Link
              href="/writing"
              className="stamp-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs"
            >
              Latihan Writing Lagi
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <section className="w-result-block paper paper-ink flex flex-col items-start justify-between gap-6 p-6 sm:flex-row sm:items-center">
          <div className="space-y-1.5">
            <span className="sticker">
              WRITING {session.taskType.toUpperCase()} • {session.dateKey}
            </span>
            <h1 className="display-sm text-foreground">{session.topic}</h1>
            <p className="text-xs text-muted-foreground tabular-nums">
              Jumlah kata: {evaluation.wordCount} kata • Durasi:{' '}
              {Math.round(session.durationSeconds / 60)} menit
            </p>
          </div>
          <div className="flex flex-col items-center rounded-2xl border-2 border-foreground/75 bg-accent px-7 py-4 text-accent-foreground shadow-[3px_3px_0_0_var(--ink-shadow)]">
            <span className="text-[11px] font-bold uppercase tracking-wider">
              Overall Band
            </span>
            <span
              ref={scoreRef}
              className="mt-1 text-5xl font-extrabold tracking-tight tabular-nums"
            >
              0.0
            </span>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          {criteriaList.map((item) => (
            <div key={item.key} className="w-result-block paper space-y-2.5 p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-foreground">{item.key}</h2>
                <span className="rounded-lg border border-border bg-accent/30 px-2.5 py-0.5 text-sm font-extrabold text-foreground tabular-nums">
                  {item.data.score.toFixed(1)}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-foreground">{item.data.feedbackId}</p>
              <p className="text-[11px] italic text-muted-foreground">{item.data.feedbackEn}</p>
            </div>
          ))}
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <div className="w-result-block paper space-y-3 p-5">
            <div className="flex items-center gap-2 text-accent-strong">
              <CheckCircle2 className="h-4 w-4" />
              <h2 className="text-sm font-bold text-foreground">Kelebihan Esai Anda</h2>
            </div>
            <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-foreground">
              {evaluation.strengthsId.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>

          <div className="w-result-block paper space-y-3 p-5">
            <div className="flex items-center gap-2 text-streak">
              <Target className="h-4 w-4" />
              <h2 className="text-sm font-bold text-foreground">Prioritas Perbaikan</h2>
            </div>
            <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-foreground">
              {evaluation.improvementsId.map((imp, i) => (
                <li key={i}>{imp}</li>
              ))}
            </ul>
          </div>
        </section>

        <section className="w-result-block paper space-y-4 p-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-accent-strong" />
            <h2 className="text-sm font-bold text-foreground">
              Upgrade Kalimat Akademik (Band 8.0+)
            </h2>
          </div>
          <div className="space-y-3">
            {evaluation.sentenceUpgrades.map((up, idx) => (
              <div
                key={idx}
                className="space-y-2 rounded-xl border border-border bg-muted/45 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-muted-foreground">
                    Kalimat Anda:
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        saveVocabCard({
                          kind: 'vocab',
                          term: up.upgraded,
                          original: up.original,
                          noteId: up.explanationId,
                          source: 'writing',
                        });
                        setSavedUpgrades((prev) => ({ ...prev, [idx]: true }));
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2 py-0.5 text-[10px] font-bold text-accent-strong hover:bg-muted"
                    >
                      {savedUpgrades[idx] ? (
                        <>
                          <Check className="h-3 w-3" />
                          Tersimpan ✓
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="h-3 w-3" />
                          Simpan ke Vocab
                        </>
                      )}
                    </button>
                    <span className="rounded bg-accent px-2 py-0.5 text-[10px] font-bold text-accent-foreground">
                      {up.targetBand}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-danger line-through">{up.original}</p>
                <p className="text-sm font-bold text-accent-strong">{up.upgraded}</p>
                <p className="text-xs text-muted-foreground">{up.explanationId}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <div className="w-result-block paper space-y-2.5 p-5">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-skill-reading" />
              <h2 className="text-sm font-bold text-foreground">Esai Anda</h2>
            </div>
            <p className="prose-reading whitespace-pre-line text-xs text-foreground">
              {session.essay}
            </p>
          </div>

          <div className="w-result-block paper space-y-2.5 p-5">
            <div className="flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-streak" />
              <h2 className="text-sm font-bold text-foreground">Model Essay Band 8.0+</h2>
            </div>
            <p className="prose-reading whitespace-pre-line text-xs text-foreground">
              {evaluation.modelEssay}
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

export default function WritingResultPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
          Memuat hasil evaluasi Writing...
        </div>
      }
    >
      <WritingResultContent />
    </Suspense>
  );
}
