'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import {
  Award,
  BookOpen,
  Calendar,
  CalendarPlus,
  Compass,
  FileText,
  Flame,
  Headphones,
  Menu,
  MessageCircle,
  Mic,
  Play,
  SlidersHorizontal,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import { AccountButton } from '@/components/AccountButton';
import { ApiKeyModal } from '@/components/ApiKeyModal';
import { BackupModal } from '@/components/BackupModal';
import { BandTrendChart, BandTrendPoint } from '@/components/BandTrendChart';
import { ContributionHeatmap } from '@/components/ContributionHeatmap';
import { DashboardSidebar } from '@/components/DashboardSidebar';
import { FeedbackModal } from '@/components/FeedbackModal';
import { OnboardingModal } from '@/components/OnboardingModal';
import { StreakPetCard } from '@/components/StreakPetCard';
import { ThemeToggle } from '@/components/ThemeToggle';
import { deleteAudioBlob } from '@/lib/audioStorage';
import { downloadStudyPlanIcs } from '@/lib/ics';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { deleteSpeakingAudioFromCloud } from '@/lib/supabase/audioSync';
import {
  buildHeatmapData,
  calculateStreak,
  CLOUD_SYNCED_EVENT,
  deleteListeningSession,
  deleteReadingSession,
  deleteSession,
  deleteWritingSession,
  getListeningSessions,
  getLocalDateKey,
  getPlacementResult,
  getReadingSessions,
  getSavedApiKey,
  getSessions,
  getStudyGoal,
  getVocabCards,
  getWritingSessions,
  isOnboardingDone,
  saveStudyGoal,
  TrackableSession,
} from '@/lib/storage';
import {
  ListeningSession,
  PlacementResult,
  PracticeMode,
  ReadingSession,
  SpeakingSession,
  StudyGoal,
  VocabCard,
  WritingSession,
} from '@/types/ielts';

const PRACTICE_MODES: {
  mode: PracticeMode;
  title: string;
  badge: string;
  desc: string;
}[] = [
  {
    mode: 'part1',
    title: 'Part 1: Interview',
    badge: '3–4 Menit',
    desc: 'Pertanyaan cepat seputar topik harian (hobi, pekerjaan, kampung halaman).',
  },
  {
    mode: 'part2',
    title: 'Part 2: Cue Card',
    badge: '1m Prep + 2m Speak',
    desc: 'Monolog terstruktur dengan kartu topik dan timer persiapan otomatis.',
  },
  {
    mode: 'part3',
    title: 'Part 3: Discussion',
    badge: '4–5 Menit',
    desc: 'Diskusi analitis dan opini mendalam untuk mengejar Band 7.5+.',
  },
  {
    mode: 'full',
    title: 'Full Simulation',
    badge: 'Part 1 → 2 → 3',
    desc: 'Simulasi lengkap bertahap seperti ujian IELTS Speaking asli.',
  },
];

type CombinedHistoryItem =
  | { kind: 'speaking'; session: SpeakingSession }
  | { kind: 'writing'; session: WritingSession }
  | { kind: 'reading'; session: ReadingSession }
  | { kind: 'listening'; session: ListeningSession };

export default function DashboardPage() {
  const pageRef = useRef<HTMLDivElement>(null);
  const [sessions, setSessions] = useState<SpeakingSession[]>([]);
  const [writingSessions, setWritingSessions] = useState<WritingSession[]>([]);
  const [readingSessions, setReadingSessions] = useState<ReadingSession[]>([]);
  const [listeningSessions, setListeningSessions] = useState<ListeningSession[]>([]);
  const [vocabCards, setVocabCards] = useState<VocabCard[]>([]);
  const [placementResult, setPlacementResult] = useState<PlacementResult | null>(null);
  const [studyGoal, setStudyGoal] = useState<StudyGoal>({
    targetBand: 7.5,
    examDate: '',
    dailyTargetSessions: 2,
  });
  const [editingGoal, setEditingGoal] = useState(false);
  const [reminderTime, setReminderTime] = useState('19:00');
  const [icsExported, setIcsExported] = useState(false);

  const [hasByok, setHasByok] = useState(false);
  const [isKeyModalOpen, setIsKeyModalOpen] = useState(false);
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  const reloadAllData = useCallback(() => {
    const sp = getSessions();
    const wr = getWritingSessions();
    const rd = getReadingSessions();
    const ls = getListeningSessions();
    setSessions(sp);
    setWritingSessions(wr);
    setReadingSessions(rd);
    setListeningSessions(ls);
    setVocabCards(getVocabCards());
    setStudyGoal(getStudyGoal());
    setPlacementResult(getPlacementResult());
    setHasByok(Boolean(getSavedApiKey()));
    return { total: sp.length + wr.length + rd.length + ls.length };
  }, []);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const { total } = reloadAllData();
      if (!isOnboardingDone() && total === 0) {
        setIsOnboardingOpen(true);
      }
      setMounted(true);
    });

    const handleCloudSynced = () => {
      reloadAllData();
    };
    window.addEventListener(CLOUD_SYNCED_EVENT, handleCloudSynced);
    return () => {
      cancelled = true;
      window.removeEventListener(CLOUD_SYNCED_EVENT, handleCloudSynced);
    };
  }, [reloadAllData]);

  useEffect(() => {
    if (!mounted) return;
    const ctx = gsap.context(() => {
      gsap.from('.dash-animate', {
        y: 16,
        opacity: 0,
        duration: 0.5,
        stagger: 0.05,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }, pageRef);

    return () => ctx.revert();
  }, [mounted]);

  const combinedSessions = useMemo<TrackableSession[]>(() => {
    return [
      ...sessions,
      ...writingSessions,
      ...readingSessions,
      ...listeningSessions,
    ].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [sessions, writingSessions, readingSessions, listeningSessions]);

  const combinedHistory = useMemo<CombinedHistoryItem[]>(() => {
    const items: CombinedHistoryItem[] = [
      ...sessions.map((session) => ({ kind: 'speaking' as const, session })),
      ...writingSessions.map((session) => ({ kind: 'writing' as const, session })),
      ...readingSessions.map((session) => ({ kind: 'reading' as const, session })),
      ...listeningSessions.map((session) => ({ kind: 'listening' as const, session })),
    ];
    return items.sort(
      (a, b) =>
        new Date(b.session.createdAt).getTime() - new Date(a.session.createdAt).getTime()
    );
  }, [sessions, writingSessions, readingSessions, listeningSessions]);

  const trendPoints = useMemo<BandTrendPoint[]>(() => {
    return [
      ...sessions.map((s) => ({
        id: `sp-${s.id}`,
        dateKey: s.dateKey,
        createdAt: s.createdAt,
        skill: 'speaking' as const,
        band: s.evaluation.overallBand,
        label: s.topic,
      })),
      ...writingSessions.map((w) => ({
        id: `wr-${w.id}`,
        dateKey: w.dateKey,
        createdAt: w.createdAt,
        skill: 'writing' as const,
        band: w.evaluation.overallBand,
        label: w.topic,
      })),
      ...readingSessions.map((r) => ({
        id: `rd-${r.id}`,
        dateKey: r.dateKey,
        createdAt: r.createdAt,
        skill: 'reading' as const,
        band: r.evaluation.overallBand,
        label: r.title,
      })),
      ...listeningSessions.map((l) => ({
        id: `ls-${l.id}`,
        dateKey: l.dateKey,
        createdAt: l.createdAt,
        skill: 'listening' as const,
        band: l.evaluation.overallBand,
        label: l.title,
      })),
    ];
  }, [sessions, writingSessions, readingSessions, listeningSessions]);

  const heatmapDays = useMemo(
    () => (mounted ? buildHeatmapData(combinedSessions, 140) : []),
    [mounted, combinedSessions]
  );
  const streak = useMemo(
    () => (mounted ? calculateStreak(combinedSessions) : 0),
    [mounted, combinedSessions]
  );

  const todayCount = useMemo(() => {
    if (!mounted) return 0;
    const todayKey = getLocalDateKey();
    return combinedSessions.filter((s) => s.dateKey === todayKey).length;
  }, [mounted, combinedSessions]);

  const daysUntilExam = useMemo(() => {
    if (!mounted || !studyGoal.examDate) return null;
    const target = new Date(`${studyGoal.examDate}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  }, [mounted, studyGoal.examDate]);

  const stats = useMemo(() => {
    const avgOf = (list: { evaluation: { overallBand: number } }[]) =>
      list.length > 0
        ? Math.round(
            (list.reduce((sum, s) => sum + s.evaluation.overallBand, 0) / list.length) *
              2
          ) / 2
        : 0;

    const totalCount = combinedSessions.length;
    const latest = totalCount > 0 ? combinedSessions[0].evaluation.overallBand : 0;
    const avg =
      totalCount > 0
        ? combinedSessions.reduce((sum, s) => sum + s.evaluation.overallBand, 0) /
          totalCount
        : 0;

    const speakingAvg = avgOf(sessions);
    const writingAvg = avgOf(writingSessions);
    const readingAvg = avgOf(readingSessions);
    const listeningAvg = avgOf(listeningSessions);

    const fluency =
      sessions.length > 0
        ? Math.round(
            (sessions.reduce(
              (sum, s) => sum + s.evaluation.criteria.fluencyCoherence.score,
              0
            ) /
              sessions.length) *
              10
          ) / 10
        : 0;
    const lexical =
      sessions.length > 0
        ? Math.round(
            (sessions.reduce(
              (sum, s) => sum + s.evaluation.criteria.lexicalResource.score,
              0
            ) /
              sessions.length) *
              10
          ) / 10
        : 0;
    const grammar =
      sessions.length > 0
        ? Math.round(
            (sessions.reduce(
              (sum, s) => sum + s.evaluation.criteria.grammaticalRange.score,
              0
            ) /
              sessions.length) *
              10
          ) / 10
        : 0;
    const pronunciation =
      sessions.length > 0
        ? Math.round(
            (sessions.reduce(
              (sum, s) => sum + s.evaluation.criteria.pronunciation.score,
              0
            ) /
              sessions.length) *
              10
          ) / 10
        : 0;

    return {
      latest,
      average: Math.round(avg * 2) / 2,
      speakingAvg,
      writingAvg,
      readingAvg,
      listeningAvg,
      fluency,
      lexical,
      grammar,
      pronunciation,
    };
  }, [
    combinedSessions,
    sessions,
    writingSessions,
    readingSessions,
    listeningSessions,
  ]);

  const weakestAction = useMemo(() => {
    const skillCandidates = [
      {
        label: 'Speaking',
        val: stats.speakingAvg,
        count: sessions.length,
        href: '/practice?mode=part2',
        cta: 'Latih Speaking Sekarang',
      },
      {
        label: 'Writing',
        val: stats.writingAvg,
        count: writingSessions.length,
        href: '/writing',
        cta: 'Latih Writing Sekarang',
      },
      {
        label: 'Reading',
        val: stats.readingAvg,
        count: readingSessions.length,
        href: '/reading',
        cta: 'Latih Reading Sekarang',
      },
      {
        label: 'Listening',
        val: stats.listeningAvg,
        count: listeningSessions.length,
        href: '/listening',
        cta: 'Latih Listening Sekarang',
      },
    ];

    const untested = skillCandidates.find((s) => s.count === 0);
    const tested = skillCandidates.filter((s) => s.count > 0).sort((a, b) => a.val - b.val);

    if (tested.length === 0) {
      return {
        headline: 'Belum ada data kelemahan',
        desc: 'Selesaikan minimal 1 latihan agar sistem otomatis menemukan skill yang paling perlu ditingkatkan.',
        href: '/placement',
        cta: 'Ikuti Placement Mini Test',
      };
    }

    const weakest = tested[0];
    if (weakest.val < studyGoal.targetBand) {
      return {
        headline: `Kelemahan Terbesar: ${weakest.label} (${weakest.val.toFixed(1)})`,
        desc: `Rata-rata ${weakest.label} Anda masih ${(studyGoal.targetBand - weakest.val).toFixed(1)} poin di bawah Target Band ${studyGoal.targetBand.toFixed(1)}.`,
        href: weakest.href,
        cta: weakest.cta,
      };
    }

    if (untested) {
      return {
        headline: `Lengkapi Profil Skill: ${untested.label}`,
        desc: `Skor modul lain sudah bagus! Coba 1 sesi ${untested.label} agar peta 4-skill Anda lengkap.`,
        href: untested.href,
        cta: untested.cta,
      };
    }

    return {
      headline: `Pertajam ${weakest.label} (${weakest.val.toFixed(1)})`,
      desc: 'Semua 4 skill sudah tercapai atau mendekati target. Pertahankan konsistensi harian Anda.',
      href: weakest.href,
      cta: weakest.cta,
    };
  }, [
    stats,
    sessions.length,
    writingSessions.length,
    readingSessions.length,
    listeningSessions.length,
    studyGoal.targetBand,
  ]);

  const adaptivePlan = useMemo(() => {
    const unmasteredCount = vocabCards.filter((c) => !c.mastered).length;

    if (combinedSessions.length === 0) {
      return {
        title: placementResult
          ? `Mulai Sesi Pertama (Est. Awal Band ${placementResult.estimatedBand.toFixed(1)})`
          : 'Mulai Halaman Jurnal Pertama Anda',
        desc: 'Pilih Reading Lab, Listening Lab, Speaking, atau Writing agar Heatmap & Grafik Tren Anda mulai tercatat.',
        href: '/practice?mode=part2',
        cta: 'Mulai Speaking Part 2',
      };
    }

    if (unmasteredCount >= 3) {
      return {
        title: `Review ${unmasteredCount} Kartu Vocab & Pronunciation`,
        desc: 'Ada catatan koreksi yang belum ditandai hafal. Ulangi sebentar lewat Flashcard Drill supaya langsung nempel!',
        href: '/vocab',
        cta: 'Buka Vocab Deck',
      };
    }

    if (sessions.length > 0) {
      const pairs = [
        {
          key: 'Fluency & Coherence',
          val: stats.fluency,
          href: '/practice?mode=part2',
          cta: 'Latih Speaking Part 2',
        },
        {
          key: 'Lexical Resource',
          val: stats.lexical,
          href: '/talk',
          cta: 'Latih Vocab di 1v1 Talk',
        },
        {
          key: 'Grammatical Range',
          val: stats.grammar,
          href: '/writing',
          cta: 'Latih Grammar di Writing',
        },
        {
          key: 'Pronunciation',
          val: stats.pronunciation,
          href: '/talk',
          cta: 'Latih Pronounce di 1v1 Talk',
        },
      ].sort((a, b) => a.val - b.val);

      const weakest = pairs[0];
      return {
        title: `Fokus Hari Ini: Tingkatkan ${weakest.key}`,
        desc: `Kriteria Speaking terendah ada di ${weakest.key} (${weakest.val.toFixed(1)}). Selesaikan target ${studyGoal.dailyTargetSessions} sesi hari ini untuk mengejar Band ${studyGoal.targetBand.toFixed(1)}.`,
        href: weakest.href,
        cta: weakest.cta,
      };
    }

    return {
      title: weakestAction.headline,
      desc: weakestAction.desc,
      href: weakestAction.href,
      cta: weakestAction.cta,
    };
  }, [
    combinedSessions.length,
    placementResult,
    vocabCards,
    sessions.length,
    stats,
    studyGoal,
    weakestAction,
  ]);

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    saveStudyGoal(studyGoal);
    setEditingGoal(false);
  };

  const handleExportIcs = () => {
    downloadStudyPlanIcs({
      targetBand: studyGoal.targetBand,
      dailySessions: studyGoal.dailyTargetSessions,
      reminderTime,
      fromDateKey: getLocalDateKey(),
    });
    setIcsExported(true);
    setTimeout(() => setIcsExported(false), 3000);
  };

  const handleDeleteSpeaking = (id: string) => {
    const target = sessions.find((s) => s.id === id);
    deleteSession(id);
    void deleteAudioBlob(id);
    if (target?.cloudAudioPath) {
      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        void deleteSpeakingAudioFromCloud(supabase, target.cloudAudioPath);
      }
    }
    setSessions(getSessions());
  };

  const handleDeleteWriting = (id: string) => {
    deleteWritingSession(id);
    setWritingSessions(getWritingSessions());
  };

  const handleDeleteReading = (id: string) => {
    deleteReadingSession(id);
    setReadingSessions(getReadingSessions());
  };

  const handleDeleteListening = (id: string) => {
    deleteListeningSession(id);
    setListeningSessions(getListeningSessions());
  };

  const unmasteredVocabCount = useMemo(
    () => vocabCards.filter((c) => !c.mastered).length,
    [vocabCards]
  );

  return (
    <div ref={pageRef} className="min-h-screen bg-background text-foreground lg:flex">
      <DashboardSidebar
        hasByok={hasByok}
        unmasteredVocabCount={unmasteredVocabCount}
        onOpenApiKey={() => setIsKeyModalOpen(true)}
        onOpenBackup={() => setIsBackupModalOpen(true)}
        onOpenFeedback={() => setIsFeedbackOpen(true)}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="min-w-0 flex-1">
        {/* Minimal Mobile-Only Top Bar */}
        <header className="sticky top-0 z-30 border-b border-border bg-card lg:hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Buka menu navigasi"
                className="rounded-xl border border-border bg-background p-2 text-foreground hover:bg-muted"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-foreground/75 bg-accent text-accent-foreground shadow-[2px_2px_0_0_var(--ink-shadow)]">
                  <Mic className="h-4 w-4" />
                </div>
                <span className="font-display text-sm font-extrabold tracking-tight text-foreground">
                  SpeakPrep AI
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <ThemeToggle />
              <AccountButton />
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
        {/* Hero + Reactive Streak Pet */}
        <section className="dash-animate grid gap-5 lg:grid-cols-12">
          <div className="paper paper-ink flex flex-col justify-between gap-4 p-6 lg:col-span-7">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="sticker">
                  <Sparkles className="h-3 w-3" />
                  Speaking • Writing • Reading • Listening
                </span>
                {placementResult && (
                  <Link
                    href="/placement"
                    className="rounded-md border border-border bg-muted px-2.5 py-0.5 text-[11px] font-bold text-foreground hover:brightness-95 tabular-nums"
                  >
                    Placement: Est. Band {placementResult.estimatedBand.toFixed(1)}
                  </Link>
                )}
              </div>
              <h1 className="display text-3xl text-foreground sm:text-4xl">
                Jurnal Latihan IELTS yang <span className="hl">Terstruktur</span>
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
                Latih ke-4 skill IELTS lengkap dalam satu tempat: Speaking Simulator, AI Writing Evaluator, Reading &amp; Listening Lab, 1v1 AI Talk, dan 304+ Vocab Deck.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Link
                href="/mock"
                className="stamp-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs"
              >
                <Trophy className="h-4 w-4" />
                Full Mock Exam (4 Skill)
              </Link>
              <Link
                href="/practice?mode=full"
                className="inline-flex items-center gap-2 rounded-xl border border-border bg-muted px-4 py-2.5 text-xs font-bold text-foreground hover:brightness-95"
              >
                <Mic className="h-4 w-4 text-skill-speaking" />
                Simulasi Speaking
              </Link>
              <Link
                href="/placement"
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-muted px-4 py-2.5 text-xs font-bold text-foreground hover:brightness-95"
              >
                <Compass className="h-4 w-4 text-accent-strong" />
                {placementResult ? 'Ulangi Tes Penempatan' : 'Tes Penempatan (8 Soal)'}
              </Link>
              <button
                type="button"
                onClick={() => setIsOnboardingOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                Panduan Mulai
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <StreakPetCard
              streak={streak}
              todayCount={todayCount}
              dailyTarget={studyGoal.dailyTargetSessions}
            />
          </div>
        </section>

        {/* Target Band & Adaptive Daily Study Plan + .ics Calendar Export */}
        <section className="dash-animate paper space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-muted text-accent-strong">
                <Target className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  Target Band &amp; Rencana Belajar Harian
                </h2>
                <p className="text-xs text-muted-foreground tabular-nums">
                  Target:{' '}
                  <span className="font-bold text-foreground">
                    Band {studyGoal.targetBand.toFixed(1)}
                  </span>
                  {' • '}
                  {daysUntilExam !== null
                    ? daysUntilExam > 0
                      ? `H-${daysUntilExam} menuju ujian`
                      : daysUntilExam === 0
                        ? 'Hari H Ujian!'
                        : 'Tanggal ujian terlewat'
                    : 'Tanggal ujian belum diatur'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-xl border border-border bg-background px-2.5 py-1 text-xs">
                <span className="text-muted-foreground">Jam:</span>
                <input
                  type="time"
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                  className="bg-transparent font-semibold text-foreground focus:outline-none tabular-nums"
                />
              </div>
              <button
                type="button"
                onClick={handleExportIcs}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-muted px-3 py-1.5 text-xs font-semibold text-foreground hover:brightness-95"
              >
                <CalendarPlus className="h-3.5 w-3.5 text-accent-strong" />
                {icsExported ? 'Jadwal Diunduh ✓' : 'Export Kalender (.ics)'}
              </button>
              <button
                type="button"
                onClick={() => setEditingGoal((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {editingGoal ? 'Tutup' : 'Atur Target'}
              </button>
            </div>
          </div>

          {editingGoal && (
            <form
              onSubmit={handleSaveGoal}
              className="grid gap-3 rounded-xl border border-border bg-muted/60 p-4 sm:grid-cols-4 sm:items-end"
            >
              <label className="space-y-1 text-xs">
                <span className="font-medium text-muted-foreground">Target Band</span>
                <select
                  value={studyGoal.targetBand}
                  onChange={(e) =>
                    setStudyGoal((g) => ({ ...g, targetBand: Number(e.target.value) }))
                  }
                  className="w-full rounded-lg border border-input bg-card px-3 py-2 text-xs text-foreground focus:outline-none"
                >
                  {[5.5, 6.0, 6.5, 7.0, 7.5, 8.0, 8.5, 9.0].map((b) => (
                    <option key={b} value={b}>
                      Band {b.toFixed(1)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs">
                <span className="flex items-center gap-1 font-medium text-muted-foreground">
                  <Calendar className="h-3 w-3" /> Tanggal Ujian
                </span>
                <input
                  type="date"
                  value={studyGoal.examDate}
                  onChange={(e) =>
                    setStudyGoal((g) => ({ ...g, examDate: e.target.value }))
                  }
                  className="w-full rounded-lg border border-input bg-card px-3 py-2 text-xs text-foreground focus:outline-none"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-medium text-muted-foreground">
                  Target Sesi / Hari
                </span>
                <select
                  value={studyGoal.dailyTargetSessions}
                  onChange={(e) =>
                    setStudyGoal((g) => ({
                      ...g,
                      dailyTargetSessions: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-lg border border-input bg-card px-3 py-2 text-xs text-foreground focus:outline-none"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} sesi / hari
                    </option>
                  ))}
                </select>
              </label>

              <button type="submit" className="stamp-btn rounded-xl px-4 py-2 text-xs">
                Simpan Target
              </button>
            </form>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {/* Progress Bars */}
            <div className="space-y-3 rounded-xl border border-border bg-muted/45 p-4">
              <div className="space-y-1">
                <div className="flex justify-between text-xs tabular-nums">
                  <span className="text-muted-foreground">
                    Rata-rata Saat Ini vs Target
                  </span>
                  <span className="font-bold text-foreground">
                    {stats.average > 0 ? stats.average.toFixed(1) : '0.0'} /{' '}
                    {studyGoal.targetBand.toFixed(1)}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-border">
                  <div
                    className="h-full rounded-full bg-accent-strong transition-all duration-700"
                    style={{
                      width: `${Math.min(
                        100,
                        (stats.average / studyGoal.targetBand) * 100
                      )}%`,
                    }}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs tabular-nums">
                  <span className="text-muted-foreground">Stempel Latihan Hari Ini</span>
                  <span className="font-bold text-foreground">
                    {todayCount} / {studyGoal.dailyTargetSessions} sesi
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-border">
                  <div
                    className="h-full rounded-full bg-skill-reading transition-all duration-700"
                    style={{
                      width: `${Math.min(
                        100,
                        (todayCount / studyGoal.dailyTargetSessions) * 100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Adaptive Recommendation */}
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-muted/45 p-4">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-streak">
                  <Compass className="h-3.5 w-3.5" />
                  Saran Latihan Adaptif
                </span>
                <p className="text-sm font-bold text-foreground">{adaptivePlan.title}</p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {adaptivePlan.desc}
                </p>
              </div>
              <Link
                href={adaptivePlan.href}
                className="stamp-btn inline-flex w-fit items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs"
              >
                {adaptivePlan.cta}
              </Link>
            </div>
          </div>
        </section>

        {/* KPI Cards */}
        <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="dash-animate paper p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Band Terakhir</span>
              <Award className="h-4 w-4 text-accent-strong" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-foreground tabular-nums">
              {stats.latest > 0 ? stats.latest.toFixed(1) : '-'}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">Skala resmi 0.0 – 9.0</p>
          </div>

          <div className="dash-animate paper p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Rata-rata 4 Skill</span>
              <TrendingUp className="h-4 w-4 text-skill-reading" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-foreground tabular-nums">
              {stats.average > 0 ? stats.average.toFixed(1) : '-'}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
              Dari {combinedSessions.length} sesi total
            </p>
          </div>

          <div className="dash-animate paper p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Streak Harian</span>
              <Flame className="h-4 w-4 text-streak" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-foreground tabular-nums">
              {streak} Hari
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Semua 4 skill IELTS
            </p>
          </div>

          <div className="dash-animate paper p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Vocab Deck</span>
              <BookOpen className="h-4 w-4 text-skill-listening" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-foreground tabular-nums">
              {vocabCards.length}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
              {unmasteredVocabCount} kartu perlu diulang
            </p>
          </div>
        </section>

        {/* Band Trend Chart + 4-Skill Map & Weakest Detector */}
        <section className="grid gap-6 lg:grid-cols-3">
          <div className="dash-animate paper p-5 lg:col-span-2">
            <BandTrendChart
              points={trendPoints}
              targetBand={studyGoal.targetBand}
            />
          </div>

          <div className="dash-animate paper flex flex-col justify-between gap-4 p-5">
            <div className="space-y-3.5">
              <div>
                <h2 className="text-base font-bold text-foreground">
                  Peta 4 Skill IELTS
                </h2>
                <p className="text-xs text-muted-foreground">
                  Rata-rata skor per modul latihan Anda.
                </p>
              </div>
              {[
                {
                  label: 'Speaking',
                  val: stats.speakingAvg,
                  count: sessions.length,
                  barColor: 'var(--skill-speaking)',
                },
                {
                  label: 'Writing',
                  val: stats.writingAvg,
                  count: writingSessions.length,
                  barColor: 'var(--skill-writing)',
                },
                {
                  label: 'Reading',
                  val: stats.readingAvg,
                  count: readingSessions.length,
                  barColor: 'var(--skill-reading)',
                },
                {
                  label: 'Listening',
                  val: stats.listeningAvg,
                  count: listeningSessions.length,
                  barColor: 'var(--skill-listening)',
                },
              ].map((item) => (
                <div key={item.label} className="space-y-1">
                  <div className="flex justify-between text-xs tabular-nums">
                    <span className="font-semibold text-foreground">
                      {item.label}{' '}
                      <span className="text-[10px] font-normal text-muted-foreground">
                        ({item.count}×)
                      </span>
                    </span>
                    <span className="font-bold text-foreground">
                      {item.val > 0 ? item.val.toFixed(1) : '-'}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${Math.min(100, (item.val / 9) * 100)}%`,
                        backgroundColor: item.barColor,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-streak/40 bg-streak/10 p-3.5 space-y-2">
              <p className="text-xs font-bold text-foreground">
                {weakestAction.headline}
              </p>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                {weakestAction.desc}
              </p>
              <Link
                href={weakestAction.href}
                className="stamp-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px]"
              >
                {weakestAction.cta}
              </Link>
            </div>
          </div>
        </section>

        {/* Heatmap + Speaking Criteria Breakdown */}
        <section className="grid gap-6 lg:grid-cols-3">
          <div className="dash-animate paper p-5 lg:col-span-2">
            <div className="mb-4">
              <h2 className="text-base font-bold text-foreground">
                Peta Stempel Latihan (20 Minggu Terakhir)
              </h2>
              <p className="text-xs text-muted-foreground">
                Setiap sesi Speaking, Writing, Reading, atau Listening memberi stempel hijau limau di jurnal harian Anda.
              </p>
            </div>
            <ContributionHeatmap days={heatmapDays} />
          </div>

          <div className="dash-animate paper p-5">
            <h2 className="text-base font-bold text-foreground">Rata-rata Speaking</h2>
            <p className="mb-4 text-xs text-muted-foreground">
              Berdasarkan 4 rubrik penilaian resmi IELTS Speaking.
            </p>
            <div className="space-y-3.5">
              {[
                {
                  label: 'Fluency & Coherence',
                  val: stats.fluency,
                  barColor: 'var(--skill-listening)',
                },
                {
                  label: 'Lexical Resource',
                  val: stats.lexical,
                  barColor: 'var(--skill-reading)',
                },
                {
                  label: 'Grammatical Range',
                  val: stats.grammar,
                  barColor: 'var(--skill-writing)',
                },
                {
                  label: 'Pronunciation',
                  val: stats.pronunciation,
                  barColor: 'var(--skill-speaking)',
                },
              ].map((item) => (
                <div key={item.label} className="space-y-1">
                  <div className="flex justify-between text-xs tabular-nums">
                    <span className="font-medium text-foreground">{item.label}</span>
                    <span className="font-bold text-foreground">
                      {item.val > 0 ? item.val.toFixed(1) : '-'}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${Math.min(100, (item.val / 9) * 100)}%`,
                        backgroundColor: item.barColor,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Feature Spotlights: Reading, Listening, 1v1 Talk, Writing */}
        <section className="dash-animate grid gap-4 md:grid-cols-2">
          <div className="paper paper-ink flex flex-col justify-between gap-4 p-5">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted px-2.5 py-0.5 text-[11px] font-bold text-skill-reading">
                <BookOpen className="h-3 w-3" />
                8 Passage Cambridge • Kamus Klik AI
              </span>
              <h2 className="display-sm text-foreground">IELTS Reading Lab</h2>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Split-screen bacaan akademik &amp; soal TFNG/Matching. Klik kata Inggris mana saja untuk terjemahan kontekstual &amp; simpan ke Vocab Deck.
              </p>
            </div>
            <Link
              href="/reading"
              className="stamp-btn inline-flex w-fit items-center gap-2 rounded-xl px-4 py-2.5 text-xs"
            >
              <BookOpen className="h-4 w-4" />
              Buka Reading Lab
            </Link>
          </div>

          <div className="paper paper-ink flex flex-col justify-between gap-4 p-5">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted px-2.5 py-0.5 text-[11px] font-bold text-skill-listening">
                <Headphones className="h-3 w-3" />
                8 Set Part 1–4 • Multi-Speaker TTS
              </span>
              <h2 className="display-sm text-foreground">IELTS Listening Studio</h2>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Audio dialog &amp; monolog dibacakan Gemini Natural TTS bergantian antar pembicara (UK/AU/US) dengan soal &amp; transkrip interaktif.
              </p>
            </div>
            <Link
              href="/listening"
              className="stamp-btn inline-flex w-fit items-center gap-2 rounded-xl px-4 py-2.5 text-xs"
            >
              <Headphones className="h-4 w-4" />
              Masuk Listening Studio
            </Link>
          </div>

          <div className="paper paper-ink flex flex-col justify-between gap-4 p-5">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted px-2.5 py-0.5 text-[11px] font-bold text-skill-speaking">
                <Flame className="h-3 w-3" />
                Mode Bebas • Maskot Ekspresif
              </span>
              <h2 className="display-sm text-foreground">
                1v1 AI Talk (Santai &amp; Agak Sarkas)
              </h2>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Ngobrol santai 1v1 EN/ID dengan karakter maskot yang bisa berekspresi + koreksi Vocabulary &amp; Pronunciation langsung.
              </p>
            </div>
            <Link
              href="/talk"
              className="stamp-btn inline-flex w-fit items-center gap-2 rounded-xl px-4 py-2.5 text-xs"
            >
              <MessageCircle className="h-4 w-4" />
              Masuk 1v1 Talk
            </Link>
          </div>

          <div className="paper paper-ink flex flex-col justify-between gap-4 p-5">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted px-2.5 py-0.5 text-[11px] font-bold text-skill-writing">
                <FileText className="h-3 w-3" />
                Task 1 &amp; Task 2 • Multimodal Chart
              </span>
              <h2 className="display-sm text-foreground">AI Writing Evaluator</h2>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Editor lengkap dengan word counter, timer 20/40 menit, upload grafik Task 1, penilaian 4 rubrik, dan model essay Band 8.0+.
              </p>
            </div>
            <Link
              href="/writing"
              className="stamp-btn inline-flex w-fit items-center gap-2 rounded-xl px-4 py-2.5 text-xs"
            >
              <FileText className="h-4 w-4" />
              Mulai Latihan Writing
            </Link>
          </div>
        </section>

        {/* Speaking Practice Mode Cards */}
        <section className="dash-animate space-y-3">
          <h2 className="display-sm text-foreground">Pilih Mode Simulasi Speaking</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PRACTICE_MODES.map((item) => (
              <Link
                key={item.mode}
                href={`/practice?mode=${item.mode}`}
                className="paper group flex flex-col justify-between p-4 transition hover:-translate-y-0.5 hover:border-foreground/50"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md border border-border bg-muted px-2 py-0.5 text-[11px] font-bold text-foreground">
                      {item.badge}
                    </span>
                    <Play className="h-4 w-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-accent-strong" />
                  </div>
                  <h3 className="mt-3 text-sm font-bold text-foreground">{item.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {item.desc}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Combined Recent History (All 4 Skills) */}
        <section className="dash-animate space-y-3">
          <h2 className="display-sm text-foreground">Riwayat Sesi Terbaru</h2>
          {combinedHistory.length === 0 ? (
            <div className="paper border-dashed p-8 text-center">
              <p className="text-sm text-muted-foreground">
                Belum ada sesi latihan. Pilih modul Speaking, Writing, Reading, atau Listening di atas untuk menstempel hari pertama Anda!
              </p>
            </div>
          ) : (
            <div className="paper divide-y divide-border overflow-hidden">
              {combinedHistory.slice(0, 12).map((item) => {
                if (item.kind === 'speaking') {
                  const s = item.session;
                  return (
                    <div
                      key={`sp-${s.id}`}
                      className="flex items-center justify-between gap-4 px-5 py-3.5 transition hover:bg-muted/50"
                    >
                      <Link href={`/result/${s.id}`} className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md border border-border bg-muted px-2 py-0.5 text-[10px] font-bold text-skill-speaking">
                            SPEAKING
                          </span>
                          <span className="rounded-md bg-accent px-2 py-0.5 text-xs font-extrabold text-accent-foreground tabular-nums">
                            Band {s.evaluation.overallBand.toFixed(1)}
                          </span>
                          <span className="truncate text-sm font-semibold text-foreground">
                            {s.topic}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                          {s.mode.toUpperCase()} • {s.dateKey} • {s.durationSeconds} detik
                        </p>
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDeleteSpeaking(s.id)}
                        aria-label="Hapus sesi speaking"
                        className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                }

                if (item.kind === 'writing') {
                  const w = item.session;
                  return (
                    <div
                      key={`wr-${w.id}`}
                      className="flex items-center justify-between gap-4 px-5 py-3.5 transition hover:bg-muted/50"
                    >
                      <Link href={`/writing/${w.id}`} className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md border border-border bg-muted px-2 py-0.5 text-[10px] font-bold text-skill-writing">
                            WRITING
                          </span>
                          <span className="rounded-md bg-accent px-2 py-0.5 text-xs font-extrabold text-accent-foreground tabular-nums">
                            Band {w.evaluation.overallBand.toFixed(1)}
                          </span>
                          <span className="truncate text-sm font-semibold text-foreground">
                            {w.topic}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                          {w.taskType.toUpperCase()} • {w.dateKey} •{' '}
                          {w.evaluation.wordCount} kata
                        </p>
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDeleteWriting(w.id)}
                        aria-label="Hapus sesi writing"
                        className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                }

                if (item.kind === 'reading') {
                  const r = item.session;
                  return (
                    <div
                      key={`rd-${r.id}`}
                      className="flex items-center justify-between gap-4 px-5 py-3.5 transition hover:bg-muted/50"
                    >
                      <Link href="/reading" className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md border border-border bg-muted px-2 py-0.5 text-[10px] font-bold text-skill-reading">
                            READING
                          </span>
                          <span className="rounded-md bg-accent px-2 py-0.5 text-xs font-extrabold text-accent-foreground tabular-nums">
                            Band {r.evaluation.overallBand.toFixed(1)}
                          </span>
                          <span className="truncate text-sm font-semibold text-foreground">
                            {r.title}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                          {r.correctCount}/{r.totalQuestions} benar • {r.dateKey} •{' '}
                          {Math.round(r.durationSeconds / 60)} menit
                        </p>
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDeleteReading(r.id)}
                        aria-label="Hapus sesi reading"
                        className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                }

                const l = item.session;
                return (
                  <div
                    key={`ls-${l.id}`}
                    className="flex items-center justify-between gap-4 px-5 py-3.5 transition hover:bg-muted/50"
                  >
                    <Link href="/listening" className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md border border-border bg-muted px-2 py-0.5 text-[10px] font-bold text-skill-listening">
                          LISTENING
                        </span>
                        <span className="rounded-md bg-accent px-2 py-0.5 text-xs font-extrabold text-accent-foreground tabular-nums">
                          Band {l.evaluation.overallBand.toFixed(1)}
                        </span>
                        <span className="truncate text-sm font-semibold text-foreground">
                          {l.title}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                        Part {l.part} ({l.accent}) • {l.correctCount}/{l.totalQuestions}{' '}
                        benar • {l.dateKey}
                      </p>
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDeleteListening(l.id)}
                      aria-label="Hapus sesi listening"
                      className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-danger"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
        </main>
      </div>

      <ApiKeyModal
        isOpen={isKeyModalOpen}
        onClose={() => setIsKeyModalOpen(false)}
        onSaved={(hasKey) => setHasByok(hasKey)}
      />

      <BackupModal
        isOpen={isBackupModalOpen}
        onClose={() => setIsBackupModalOpen(false)}
        counts={{
          speaking: sessions.length,
          writing: writingSessions.length,
          reading: readingSessions.length,
          listening: listeningSessions.length,
          vocab: vocabCards.length,
        }}
        onImported={() => {
          reloadAllData();
        }}
      />

      <FeedbackModal
        isOpen={isFeedbackOpen}
        onClose={() => setIsFeedbackOpen(false)}
      />

      <OnboardingModal
        isOpen={isOnboardingOpen}
        onClose={() => setIsOnboardingOpen(false)}
        onSavedGoal={(goal) => setStudyGoal(goal)}
        onSavedKey={(hasKey) => setHasByok(hasKey)}
      />
    </div>
  );
}
