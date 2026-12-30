'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Cloud,
  FileText,
  Flame,
  Headphones,
  KeyRound,
  Layers,
  Lock,
  MessageSquare,
  Mic,
  PenTool,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { useAuth } from '@/components/AuthSyncProvider';
import { ThemeToggle } from '@/components/ThemeToggle';

type DemoTabKey = 'speaking' | 'writing' | 'mock';

interface DemoMetric {
  label: string;
  score: number;
  barClass: string;
  textClass: string;
}

interface DemoReport {
  id: DemoTabKey;
  label: string;
  badge: string;
  overall: string;
  caption: string;
  metrics: DemoMetric[];
  upgradeLabel: string;
  original: string;
  upgraded: string;
  note: string;
}

const DEMO_REPORTS: DemoReport[] = [
  {
    id: 'speaking',
    label: 'Speaking',
    badge: 'Part 2 • Fluency & Rubric',
    overall: '7.5',
    caption: '138 WPM • 2 filler words terdeteksi',
    metrics: [
      {
        label: 'Fluency & Coherence',
        score: 7.5,
        barClass: 'bg-skill-speaking',
        textClass: 'text-skill-speaking',
      },
      {
        label: 'Lexical Resource',
        score: 8.0,
        barClass: 'bg-skill-listening',
        textClass: 'text-skill-listening',
      },
      {
        label: 'Grammatical Range',
        score: 7.0,
        barClass: 'bg-skill-reading',
        textClass: 'text-skill-reading',
      },
      {
        label: 'Pronunciation',
        score: 7.5,
        barClass: 'bg-skill-writing',
        textClass: 'text-skill-writing',
      },
    ],
    upgradeLabel: 'Band 8.0+ Sentence Upgrade',
    original: 'The park is very good because it makes people relax after work.',
    upgraded:
      'The park serves as a restorative retreat, enabling residents to unwind after demanding workdays.',
    note: 'Mengganti kata umum dengan kolokasi alami ("restorative retreat", "unwind").',
  },
  {
    id: 'writing',
    label: 'Writing',
    badge: 'Task 2 • 274 Kata',
    overall: '7.0',
    caption: 'Academic Essay • Evaluasi 4 Kriteria Resmi',
    metrics: [
      {
        label: 'Task Response',
        score: 7.5,
        barClass: 'bg-skill-writing',
        textClass: 'text-skill-writing',
      },
      {
        label: 'Coherence & Cohesion',
        score: 7.0,
        barClass: 'bg-skill-reading',
        textClass: 'text-skill-reading',
      },
      {
        label: 'Lexical Resource',
        score: 7.0,
        barClass: 'bg-skill-listening',
        textClass: 'text-skill-listening',
      },
      {
        label: 'Grammatical Accuracy',
        score: 6.5,
        barClass: 'bg-skill-speaking',
        textClass: 'text-skill-speaking',
      },
    ],
    upgradeLabel: 'Band 8.0+ Revision',
    original: 'Many people think remote work is better for saving time and money.',
    upgraded:
      'Proponents argue that remote work substantially curtails both commuting time and overhead expenses.',
    note: 'Register lebih akademik dengan struktur kalimat kompleks yang ringkas.',
  },
  {
    id: 'mock',
    label: 'Full Mock',
    badge: '4 Skill • Siap Cetak PDF',
    overall: '7.5',
    caption: 'Listening → Reading → Writing → Speaking',
    metrics: [
      {
        label: 'Listening Studio',
        score: 7.5,
        barClass: 'bg-skill-listening',
        textClass: 'text-skill-listening',
      },
      {
        label: 'Reading Lab',
        score: 8.0,
        barClass: 'bg-skill-reading',
        textClass: 'text-skill-reading',
      },
      {
        label: 'Writing Task 2',
        score: 7.0,
        barClass: 'bg-skill-writing',
        textClass: 'text-skill-writing',
      },
      {
        label: 'Speaking Part 2',
        score: 7.5,
        barClass: 'bg-skill-speaking',
        textClass: 'text-skill-speaking',
      },
    ],
    upgradeLabel: 'Rekomendasi Prioritas Berikutnya',
    original: 'Skor terendah sesi ini: Writing Task 2 (7.0).',
    upgraded:
      'Latih variasi klausa kondisional & kohesi antar paragraf untuk mendorong Overall ke Band 8.0.',
    note: 'Semua hasil otomatis tersimpan ke riwayat cloud & dapat dicetak ke PDF.',
  },
];

interface FeatureItem {
  title: string;
  tag: string;
  description: string;
  icon: typeof Mic;
  iconBg: string;
  iconColor: string;
}

const FEATURES: FeatureItem[] = [
  {
    title: 'Speaking Simulator',
    tag: 'Part 1 • 2 • 3',
    description:
      'Examiner TTS natural (aksen UK/AU/US), timer resmi, metrik WPM & filler words, Coach Debrief, serta putar ulang rekaman.',
    icon: Mic,
    iconBg: 'bg-skill-speaking/15 border-skill-speaking/40',
    iconColor: 'text-skill-speaking',
  },
  {
    title: 'AI Writing Evaluator',
    tag: 'Task 1 & Task 2',
    description:
      'Dilengkapi 6 bank grafik Task 1 siap pakai (Line, Bar, Pie, Table, Process), upload gambar kustom, Model Essay, dan revisi Band 8.0+.',
    icon: PenTool,
    iconBg: 'bg-skill-writing/15 border-skill-writing/40',
    iconColor: 'text-skill-writing',
  },
  {
    title: 'Reading Lab CD-IELTS',
    tag: 'Split-Screen + AI',
    description:
      '8 passage standar Cambridge dengan panel scroll terpisah bacaan & soal, generator passage AI, kamus klik-kata, dan sorot bukti jawaban.',
    icon: BookOpen,
    iconBg: 'bg-skill-reading/15 border-skill-reading/40',
    iconColor: 'text-skill-reading',
  },
  {
    title: 'Listening Studio',
    tag: 'Multi-Speaker TTS',
    description:
      '8 set Part 1–4 yang dibacakan suara berbeda antar pembicara, generator soal AI tak terbatas, kontrol kecepatan, dan transkrip interaktif.',
    icon: Headphones,
    iconBg: 'bg-skill-listening/15 border-skill-listening/40',
    iconColor: 'text-skill-listening',
  },
  {
    title: '1v1 AI Talk',
    tag: 'Mode EN / ID',
    description:
      'Ngobrol santai bareng partner AI dengan maskot ekspresif lip-sync serta koreksi kosakata dan pelafalan langsung di tiap giliran.',
    icon: MessageSquare,
    iconBg: 'bg-skill-speaking/15 border-skill-speaking/40',
    iconColor: 'text-skill-speaking',
  },
  {
    title: 'Vocab Deck & Shadowing',
    tag: '304 Kata • SM-2',
    description:
      'Flashcard dengan penjadwalan Spaced Repetition (SRS SM-2) dan drill Shadowing untuk melatih intonasi & akurasi pengucapan per kata.',
    icon: Layers,
    iconBg: 'bg-skill-listening/15 border-skill-listening/40',
    iconColor: 'text-skill-listening',
  },
  {
    title: 'Full Mock Exam + PDF',
    tag: '4 Skill Beruntun',
    description:
      'Ujian menyeluruh Listening → Reading → Writing → Speaking dalam satu alur, ditutup satu rapor Overall Band yang siap dicetak PDF.',
    icon: FileText,
    iconBg: 'bg-skill-writing/15 border-skill-writing/40',
    iconColor: 'text-skill-writing',
  },
  {
    title: 'Cloud Sync & Streak Pet',
    tag: 'Multi-Perangkat',
    description:
      'Riwayat, skor, dan audio tersinkron lewat Supabase. Pantau konsistensi lewat Heatmap 20 minggu, Tren Band, dan Streak Pet reaktif.',
    icon: Flame,
    iconBg: 'bg-accent/35 border-foreground/30',
    iconColor: 'text-foreground',
  },
];

const STEPS = [
  {
    num: '01',
    title: 'Daftar Akun Gratis',
    description:
      'Buat akun dengan email agar seluruh skor latihan, vocab deck, dan jadwal belajar Anda tersinkron di laptop maupun HP.',
    icon: Cloud,
  },
  {
    num: '02',
    title: 'Pasang Gemini API Key',
    description:
      'Ambil API Key gratis dari Google AI Studio lalu tempel di dalam aplikasi. Key hanya disimpan di browser Anda (model BYOK).',
    icon: KeyRound,
  },
  {
    num: '03',
    title: 'Latihan & Pantau Tren',
    description:
      'Mulai dari tes penempatan atau langsung pilih modul Speaking, Writing, Reading, Listening, hingga Full Mock Exam.',
    icon: Trophy,
  },
];

const FAQS = [
  {
    question: 'Apa itu BYOK dan apakah benar-benar gratis?',
    answer:
      'BYOK (Bring Your Own Key) artinya Anda memakai Gemini API Key gratis milik sendiri dari Google AI Studio tanpa biaya langganan di SpeakPrep AI. Kuota gratis Gemini umumnya cukup untuk puluhan sesi latihan setiap hari.',
  },
  {
    question: 'Apakah akun, riwayat latihan, dan API Key saya aman?',
    answer:
      'Ya. Data latihan tiap pengguna dipisahkan ketat dengan autentikasi Supabase dan Row Level Security (RLS) Postgres. API Key Gemini Anda dipisahkan per akun dan disimpan hanya di localStorage browser perangkat Anda — tidak pernah dikirim untuk disimpan di database server.',
  },
  {
    question: 'Apakah bisa digunakan di iPhone (iOS) dan Android?',
    answer:
      'Bisa. Perekam mikrofon dan pemutar suara TTS telah disesuaikan untuk Safari iOS maupun Chrome Android. Anda juga bisa menambahkan SpeakPrep AI ke Home Screen seperti aplikasi.',
  },
  {
    question: 'Bagaimana jika saya belum punya Gemini API Key?',
    answer:
      'Anda tetap bisa menjelajahi Dashboard, mengerjakan 8 passage Reading & 8 set Listening bawaan, serta mengulang Vocab Deck 304 kata dengan sistem SRS SM-2. Saat Anda siap mengaktifkan evaluator AI, TTS natural, dan generator soal, cukup ikuti panduan 3 langkah di dalam aplikasi.',
  },
];

export function WelcomeLanding() {
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState<DemoTabKey>('speaking');
  const activeReport =
    DEMO_REPORTS.find((item) => item.id === activeTab) ?? DEMO_REPORTS[0];

  const isSignedIn = !loading && Boolean(user);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/welcome" className="flex items-center gap-2.5 group shrink-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-foreground/75 bg-accent text-accent-foreground shadow-[2px_2px_0_0_var(--ink-shadow)] transition-transform group-hover:-translate-y-0.5">
              <Mic className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <span className="font-display text-base font-extrabold tracking-tight text-foreground">
                SpeakPrep AI
              </span>
              <p className="hidden text-[11px] font-medium text-muted-foreground sm:block">
                4-Skill IELTS Field Journal
              </p>
            </div>
          </Link>

          <nav
            aria-label="Navigasi halaman depan"
            className="hidden items-center gap-6 text-xs font-semibold text-muted-foreground md:flex"
          >
            <a href="#fitur" className="transition hover:text-foreground">
              Fitur
            </a>
            <a href="#cara-kerja" className="transition hover:text-foreground">
              Cara Kerja
            </a>
            <a href="#faq" className="transition hover:text-foreground">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            {isSignedIn ? (
              <Link
                href="/"
                className="stamp-btn inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:px-4"
              >
                Buka Dashboard
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex min-h-10 items-center rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground transition hover:bg-muted sm:px-3.5"
                >
                  Masuk
                </Link>
                <Link
                  href="/login?tab=register"
                  className="stamp-btn inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 py-2 text-xs sm:px-4"
                >
                  <span className="hidden sm:inline">Mulai Gratis</span>
                  <span className="sm:hidden">Daftar</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:py-16 lg:grid-cols-12 lg:items-center lg:gap-12">
          <div className="space-y-6 lg:col-span-6">
            <span className="sticker">
              <Sparkles className="h-3 w-3" />
              Gratis Selamanya (BYOK) • 4 Skill IELTS • Android &amp; iOS
            </span>

            <h1 className="display text-4xl text-foreground sm:text-5xl">
              Latihan IELTS Terasa Seperti Punya{' '}
              <span className="hl">Examiner Asli</span>
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Satu jurnal persiapan lengkap untuk Speaking, Writing, Reading, Listening,
              1v1 AI Talk, hingga Full Mock Exam. Dapatkan evaluasi rubrik resmi,
              koreksi kalimat Band 8.0+, dan sinkronisasi progres di semua perangkat.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {isSignedIn ? (
                <Link
                  href="/"
                  className="stamp-btn inline-flex min-h-11 items-center gap-2 rounded-xl px-5 py-3 text-sm"
                >
                  Buka Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <Link
                  href="/login?tab=register"
                  className="stamp-btn inline-flex min-h-11 items-center gap-2 rounded-xl px-5 py-3 text-sm"
                >
                  Mulai Latihan Gratis
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
              <a
                href="#fitur"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-5 py-3 text-sm font-semibold text-foreground transition hover:bg-muted"
              >
                Lihat Semua Fitur
              </a>
            </div>

            <div className="grid gap-2.5 pt-2 text-xs text-muted-foreground sm:grid-cols-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-accent-strong" />
                <span>Tanpa langganan</span>
              </div>
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 shrink-0 text-accent-strong" />
                <span>API Key tetap di browser</span>
              </div>
              <div className="flex items-center gap-2">
                <Smartphone className="h-4 w-4 shrink-0 text-accent-strong" />
                <span>Siap Chrome &amp; Safari iOS</span>
              </div>
            </div>
          </div>

          {/* Interactive Demo Rapor Evaluasi AI Card */}
          <div className="lg:col-span-6">
            <div className="paper paper-ink overflow-hidden p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-accent-strong">
                    Pratinjau Rapor AI
                  </span>
                  <h2 className="display-sm text-lg text-foreground">
                    {activeReport.badge}
                  </h2>
                </div>
                <div
                  role="tablist"
                  aria-label="Contoh rapor evaluasi"
                  className="flex gap-1 rounded-xl border border-border bg-muted p-1"
                >
                  {DEMO_REPORTS.map((tab) => {
                    const selected = tab.id === activeTab;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setActiveTab(tab.id)}
                        className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                          selected
                            ? 'bg-card text-foreground shadow-sm'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="flex shrink-0 flex-col items-center justify-center rounded-2xl border border-foreground/75 bg-accent px-6 py-4 text-accent-foreground shadow-[3px_3px_0_0_var(--ink-shadow)]">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider">
                    Overall Band
                  </span>
                  <span className="font-display tabular-nums text-5xl font-extrabold leading-none">
                    {activeReport.overall}
                  </span>
                  <span className="mt-1 text-[11px] font-bold">Contoh Skor</span>
                </div>

                <div className="min-w-0 flex-1 space-y-2.5">
                  <p className="text-xs font-medium text-muted-foreground">
                    {activeReport.caption}
                  </p>
                  {activeReport.metrics.map((metric) => {
                    const widthPct = Math.round((metric.score / 9) * 100);
                    return (
                      <div key={metric.label} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-foreground">
                            {metric.label}
                          </span>
                          <span
                            className={`tabular-nums font-extrabold ${metric.textClass}`}
                          >
                            {metric.score.toFixed(1)}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${metric.barClass}`}
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-5 rounded-2xl border border-border bg-muted/60 p-4 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-foreground">
                  <Sparkles className="h-3.5 w-3.5 text-accent-strong" />
                  {activeReport.upgradeLabel}
                </div>
                <p className="mt-2 font-serif italic text-muted-foreground line-through decoration-danger/60">
                  &ldquo;{activeReport.original}&rdquo;
                </p>
                <p className="mt-1.5 font-serif text-sm font-medium text-foreground">
                  &ldquo;{activeReport.upgraded}&rdquo;
                </p>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  {activeReport.note}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section
          id="fitur"
          className="border-y border-border bg-surface/60 py-14 sm:py-16"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl space-y-3">
              <span className="sticker">8 Modul Terintegrasi</span>
              <h2 className="display text-3xl text-foreground sm:text-4xl">
                Semua Latihan <span className="hl">4 Skill IELTS</span> dalam Satu Tempat
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Dirancang untuk latihan mandiri setiap hari — dari pemanasan kosakata
                5 menit sampai simulasi ujian penuh lengkap dengan rapor PDF.
              </p>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <article
                    key={feature.title}
                    className="paper flex flex-col gap-3 p-5 transition-transform duration-150 hover:-translate-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-xl border ${feature.iconBg}`}
                      >
                        <Icon className={`h-5 w-5 ${feature.iconColor}`} />
                      </div>
                      <span className="rounded-md bg-muted px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        {feature.tag}
                      </span>
                    </div>
                    <h3 className="display-sm text-base text-foreground">
                      {feature.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {feature.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section
          id="cara-kerja"
          className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16"
        >
          <div className="max-w-2xl space-y-3">
            <span className="sticker">Cara Kerja</span>
            <h2 className="display text-3xl text-foreground sm:text-4xl">
              Siap Latihan dalam <span className="hl">3 Langkah Singkat</span>
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Tidak perlu kartu kredit. Akun dan riwayat belajar Anda terhubung otomatis
              di semua perangkat.
            </p>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="paper paper-ink relative flex flex-col gap-3 p-6"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display tabular-nums text-3xl font-extrabold text-accent-strong">
                      {step.num}
                    </span>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-muted text-foreground">
                      <Icon className="h-5 w-5" />
                    </div>
                  </div>
                  <h3 className="display-sm text-lg text-foreground">
                    {step.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {step.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* FAQ */}
        <section
          id="faq"
          className="border-t border-border bg-surface/60 py-14 sm:py-16"
        >
          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            <div className="space-y-3 text-center">
              <span className="sticker">FAQ</span>
              <h2 className="display text-3xl text-foreground sm:text-4xl">
                Pertanyaan yang Sering Ditanyakan
              </h2>
            </div>

            <div className="mt-8 space-y-3">
              {FAQS.map((faq) => (
                <details
                  key={faq.question}
                  className="paper group overflow-hidden p-5 open:border-foreground/30"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-foreground">
                    <span>{faq.question}</span>
                    <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="mt-3 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                    {faq.answer}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Bottom CTA Banner */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <div className="paper paper-ink flex flex-col items-start justify-between gap-6 p-7 sm:p-10 md:flex-row md:items-center">
            <div className="max-w-xl space-y-2.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-accent-strong">
                <ShieldCheck className="h-4 w-4" />
                Data Terisolasi RLS • BYOK Aman di Browser
              </div>
              <h2 className="display text-2xl text-foreground sm:text-3xl">
                Mulai Catat Progres Band IELTS Anda Hari Ini
              </h2>
              <p className="text-sm text-muted-foreground">
                Daftar gratis dalam satu menit dan langsung coba Reading Lab, Listening
                Studio, Speaking Simulator, serta AI Writing Evaluator.
              </p>
            </div>

            <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:items-center">
              {isSignedIn ? (
                <Link
                  href="/"
                  className="stamp-btn inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm"
                >
                  Buka Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/login?tab=register"
                    className="stamp-btn inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm"
                  >
                    Daftar Akun Gratis
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-background px-4 py-3 text-xs font-semibold text-foreground transition hover:bg-muted"
                  >
                    Sudah punya akun? Masuk
                  </Link>
                </>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <Mic className="h-4 w-4 text-accent-strong" />
            <span>SpeakPrep AI</span>
            <span className="font-normal text-muted-foreground">
              — 4-Skill IELTS Field Journal
            </span>
          </div>
          <div className="flex items-center gap-4">
            <a href="#fitur" className="hover:text-foreground">
              Fitur
            </a>
            <a href="#cara-kerja" className="hover:text-foreground">
              Cara Kerja
            </a>
            <a href="#faq" className="hover:text-foreground">
              FAQ
            </a>
            <Link href={isSignedIn ? '/' : '/login'} className="hover:text-foreground">
              {isSignedIn ? 'Dashboard' : 'Masuk'}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
