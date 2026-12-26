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
  Gauge,
  Lightbulb,
  MessageSquareQuote,
  Mic,
  Printer,
  Sparkles,
  Target,
} from 'lucide-react';
import { CoachDebrief } from '@/components/CoachDebrief';
import { ShadowingModal } from '@/components/ShadowingModal';
import { ThemeToggle } from '@/components/ThemeToggle';
import { getAudioBlob, saveAudioBlob } from '@/lib/audioStorage';
import { analyzeFluency, tokenizeTranscriptWithFillers } from '@/lib/fluencyMetrics';
import { CLOUD_SYNCED_EVENT, getSessionById, saveVocabCard } from '@/lib/storage';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { downloadSpeakingAudioFromCloud } from '@/lib/supabase/audioSync';
import { SpeakingSession } from '@/types/ielts';

function ResultContent() {
  const params = useParams<{ id: string }>();
  const pageRef = useRef<HTMLDivElement>(null);
  const scoreRef = useRef<HTMLSpanElement>(null);
  const [session, setSession] = useState<SpeakingSession | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioFromCloud, setAudioFromCloud] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [savedUpgrades, setSavedUpgrades] = useState<Record<number, boolean>>({});
  const [shadowText, setShadowText] = useState<string | null>(null);

  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;

    const loadSessionAndAudio = async (id: string) => {
      const found = getSessionById(id);
      if (cancelled) return;
      setSession(found);

      const localBlob = await getAudioBlob(id);
      if (cancelled) return;

      if (localBlob) {
        objectUrl = URL.createObjectURL(localBlob);
        setAudioUrl(objectUrl);
        setAudioFromCloud(false);
      } else if (found?.cloudAudioPath) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          const cloudBlob = await downloadSpeakingAudioFromCloud(
            supabase,
            found.cloudAudioPath
          );
          if (!cancelled && cloudBlob) {
            await saveAudioBlob(id, cloudBlob);
            objectUrl = URL.createObjectURL(cloudBlob);
            setAudioUrl(objectUrl);
            setAudioFromCloud(true);
          }
        }
      }
      if (!cancelled) setLoaded(true);
    };

    if (params?.id) {
      void loadSessionAndAudio(params.id);
    } else {
      queueMicrotask(() => {
        if (!cancelled) setLoaded(true);
      });
    }

    const handleCloudSynced = () => {
      if (params?.id) void loadSessionAndAudio(params.id);
    };
    window.addEventListener(CLOUD_SYNCED_EVENT, handleCloudSynced);
    return () => {
      cancelled = true;
      window.removeEventListener(CLOUD_SYNCED_EVENT, handleCloudSynced);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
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

      gsap.from('.result-block', {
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
        Memuat hasil evaluasi...
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center text-foreground">
        <p className="text-base font-semibold">Data sesi latihan tidak ditemukan.</p>
        <Link href="/" className="stamp-btn rounded-xl px-4 py-2 text-xs">
          Kembali ke Dashboard
        </Link>
      </div>
    );
  }

  const { evaluation } = session;
  const criteriaList = [
    { key: 'Fluency & Coherence', data: evaluation.criteria.fluencyCoherence },
    { key: 'Lexical Resource', data: evaluation.criteria.lexicalResource },
    { key: 'Grammatical Range & Accuracy', data: evaluation.criteria.grammaticalRange },
    { key: 'Pronunciation', data: evaluation.criteria.pronunciation },
  ];

  const metrics = analyzeFluency(evaluation.transcript, session.durationSeconds);
  const paceColor =
    metrics.paceTone === 'emerald'
      ? 'border-accent-strong/40 bg-accent/25 text-foreground'
      : metrics.paceTone === 'sky'
        ? 'border-skill-reading/40 bg-skill-reading/15 text-skill-reading'
        : 'border-streak/40 bg-streak/15 text-streak';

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
              href={`/practice?mode=${session.mode}`}
              className="stamp-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs"
            >
              Latihan Lagi
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        {/* Overall Band Hero */}
        <section className="result-block paper paper-ink flex flex-col items-start justify-between gap-6 p-6 sm:flex-row sm:items-center">
          <div className="space-y-1.5">
            <span className="sticker">
              {session.mode.toUpperCase()} • {session.dateKey}
            </span>
            <h1 className="display-sm text-foreground">{session.topic}</h1>
            <p className="text-xs text-muted-foreground tabular-nums">
              Durasi bicara: {session.durationSeconds} detik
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

        {/* Audio Playback */}
        {audioUrl && (
          <section className="no-print result-block paper flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xs font-bold text-foreground">
                Putar Ulang Rekaman Anda{' '}
                {audioFromCloud && (
                  <span className="ml-1.5 rounded bg-accent/25 px-1.5 py-0.5 text-[10px] font-bold text-accent-strong">
                    Cloud Storage
                  </span>
                )}
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Dengarkan sambil mencocokkan transkrip &amp; feedback di bawah.
              </p>
            </div>
            <audio src={audioUrl} controls className="h-9 w-full sm:w-80" />
          </section>
        )}

        {/* Fluency Telemetry Panel */}
        <section className="result-block paper grid gap-4 p-5 sm:grid-cols-3">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Gauge className="h-3.5 w-3.5 text-accent-strong" />
              <span>Kecepatan Bicara</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-extrabold text-foreground tabular-nums">
                {metrics.wpm} WPM
              </span>
              <span className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${paceColor}`}>
                {metrics.paceLabel}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground">Ideal IELTS: 105–165 WPM</p>
          </div>

          <div className="space-y-1">
            <span className="text-xs text-muted-foreground">Total Kata Diucapkan</span>
            <p className="text-2xl font-extrabold text-foreground tabular-nums">
              {metrics.wordCount} kata
            </p>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              Dalam {session.durationSeconds} detik
            </p>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs text-muted-foreground">Filler Words</span>
            <p className="text-2xl font-extrabold text-foreground tabular-nums">
              {metrics.totalFillers}{' '}
              <span className="text-xs font-normal text-muted-foreground">terdeteksi</span>
            </p>
            {metrics.fillerBreakdown.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {metrics.fillerBreakdown.slice(0, 5).map((fb) => (
                  <span
                    key={fb.phrase}
                    className="rounded border border-streak/40 bg-streak/10 px-1.5 py-0.5 text-[10px] font-bold text-streak tabular-nums"
                  >
                    {fb.phrase} ×{fb.count}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-[11px] font-semibold text-accent-strong">
                Bersih! Minim filler words.
              </p>
            )}
          </div>
        </section>

        {/* 4 Criteria Breakdown */}
        <section className="grid gap-4 md:grid-cols-2">
          {criteriaList.map((item) => (
            <div key={item.key} className="result-block paper space-y-2.5 p-5">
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

        {/* Strengths & Improvements */}
        <section className="grid gap-4 md:grid-cols-2">
          <div className="result-block paper space-y-3 p-5">
            <div className="flex items-center gap-2 text-accent-strong">
              <CheckCircle2 className="h-4 w-4" />
              <h2 className="text-sm font-bold text-foreground">Kelebihan Anda</h2>
            </div>
            <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-foreground">
              {evaluation.strengthsId.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>

          <div className="result-block paper space-y-3 p-5">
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

        {/* Sentence Upgrades */}
        <section className="result-block paper space-y-4 p-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-accent-strong" />
            <h2 className="text-sm font-bold text-foreground">
              Upgrade Kalimat (Menuju Band 8.0+)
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
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShadowText(up.upgraded)}
                      className="no-print inline-flex items-center gap-1 rounded-lg border border-skill-speaking/40 bg-skill-speaking/10 px-2 py-0.5 text-[10px] font-bold text-skill-speaking hover:brightness-95"
                    >
                      <Mic className="h-3 w-3" />
                      Latih Ucapkan
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        saveVocabCard({
                          kind: 'vocab',
                          term: up.upgraded,
                          original: up.original,
                          noteId: up.explanationId,
                          source: 'speaking',
                        });
                        setSavedUpgrades((prev) => ({ ...prev, [idx]: true }));
                      }}
                      className="no-print inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2 py-0.5 text-[10px] font-bold text-accent-strong hover:bg-muted"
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

        {/* Transcript & Model Answer */}
        <section className="grid gap-4 md:grid-cols-2">
          <div className="result-block paper space-y-2.5 p-5">
            <div className="flex items-center gap-2">
              <MessageSquareQuote className="h-4 w-4 text-skill-reading" />
              <h2 className="text-sm font-bold text-foreground">Transkrip Jawaban Anda</h2>
            </div>
            <p className="prose-reading whitespace-pre-line text-xs text-foreground">
              {tokenizeTranscriptWithFillers(evaluation.transcript).map((tok, tIdx) =>
                tok.isFiller ? (
                  <span
                    key={tIdx}
                    className="mx-0.5 inline-block rounded border border-streak/40 bg-streak/15 px-1 text-[11px] font-bold text-streak"
                  >
                    {tok.text}
                  </span>
                ) : (
                  <span key={tIdx}>{tok.text}</span>
                )
              )}
            </p>
          </div>

          <div className="result-block paper space-y-2.5 p-5">
            <div className="flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-streak" />
              <h2 className="text-sm font-bold text-foreground">Contoh Jawaban Band 8.0+</h2>
            </div>
            <p className="prose-reading whitespace-pre-line text-xs text-foreground">
              {evaluation.modelAnswer}
            </p>
          </div>
        </section>

        <div className="no-print">
          <CoachDebrief session={session} />
        </div>
      </main>

      <ShadowingModal
        key={shadowText ?? 'shadow'}
        isOpen={Boolean(shadowText)}
        targetText={shadowText ?? ''}
        onClose={() => setShadowText(null)}
      />
    </div>
  );
}

export default function ResultPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
          Memuat hasil evaluasi...
        </div>
      }
    >
      <ResultContent />
    </Suspense>
  );
}
