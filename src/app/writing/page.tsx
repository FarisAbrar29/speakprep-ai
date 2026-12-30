'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import gsap from 'gsap';
import {
  ArrowLeft,
  Clock,
  FileText,
  ImagePlus,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  Trash2,
} from 'lucide-react';
import { ByokRequiredBanner } from '@/components/ByokRequiredBanner';
import { ThemeToggle } from '@/components/ThemeToggle';
import {
  svgMarkupToPngFile,
  WRITING_TASK1_CHARTS,
  type WritingChartPreset,
} from '@/data/writingCharts';
import { getLocalDateKey, getSavedApiKey, saveWritingSession } from '@/lib/storage';
import { confirmLeaveIfActive, useSessionGuard } from '@/lib/useSessionGuard';
import { WritingEvaluation, WritingPromptItem, WritingTaskType } from '@/types/ielts';

export default function WritingPage() {
  const router = useRouter();
  const pageRef = useRef<HTMLDivElement>(null);

  const [taskType, setTaskType] = useState<WritingTaskType>('task2');
  const [customTopic, setCustomTopic] = useState('');
  const customTopicRef = useRef(customTopic);
  useEffect(() => {
    customTopicRef.current = customTopic;
  }, [customTopic]);
  const [promptItem, setPromptItem] = useState<WritingPromptItem | null>(null);
  const [loadingPrompt, setLoadingPrompt] = useState(false);

  const [essay, setEssay] = useState('');
  const [chartFile, setChartFile] = useState<File | null>(null);
  const [chartPreviewUrl, setChartPreviewUrl] = useState<string | null>(null);
  const [activeChartPresetId, setActiveChartPresetId] = useState<string | null>(null);
  const [loadingPresetChart, setLoadingPresetChart] = useState(false);

  const [secondsLeft, setSecondsLeft] = useState(40 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPrompt = useCallback(
    async (targetTask: WritingTaskType) => {
      setLoadingPrompt(true);
      setError(null);
      setTimerRunning(false);
      setActiveChartPresetId(null);
      setSecondsLeft(targetTask === 'task1' ? 20 * 60 : 40 * 60);

      try {
        const apiKey = getSavedApiKey();
        const res = await fetch('/api/writing/prompt', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(apiKey ? { 'x-gemini-api-key': apiKey } : {}),
          },
          body: JSON.stringify({
            taskType: targetTask,
            topic: customTopicRef.current,
          }),
        });

        const data = (await res.json()) as {
          promptItem?: WritingPromptItem;
          error?: string;
        };

        if (!res.ok || !data.promptItem) {
          throw new Error(data.error ?? 'Gagal membuat soal Writing.');
        }

        setPromptItem(data.promptItem);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Terjadi kesalahan.');
      } finally {
        setLoadingPrompt(false);
      }
    },
    []
  );

  useEffect(() => {
    const id = setTimeout(() => {
      void fetchPrompt(taskType);
    }, 0);
    return () => clearTimeout(id);
  }, [taskType, fetchPrompt]);

  useEffect(() => {
    if (!promptItem) return;
    const ctx = gsap.context(() => {
      gsap.from('.writing-panel', {
        y: 14,
        opacity: 0,
        duration: 0.45,
        stagger: 0.08,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });
    }, pageRef);
    return () => ctx.revert();
  }, [promptItem]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    return () => {
      if (chartPreviewUrl) URL.revokeObjectURL(chartPreviewUrl);
    };
  }, [chartPreviewUrl]);

  const wordCount = useMemo(() => {
    return essay.trim().split(/\s+/).filter(Boolean).length;
  }, [essay]);

  const minWords = promptItem?.minWords ?? (taskType === 'task1' ? 150 : 250);
  const totalBudgetSeconds =
    (promptItem?.recommendedMinutes ?? (taskType === 'task1' ? 20 : 40)) * 60;

  const formatTimer = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleChartUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (chartPreviewUrl) URL.revokeObjectURL(chartPreviewUrl);
    setActiveChartPresetId(null);
    setChartFile(file);
    setChartPreviewUrl(URL.createObjectURL(file));
  };

  const handleSelectChartPreset = async (preset: WritingChartPreset) => {
    setLoadingPresetChart(true);
    setError(null);
    setTimerRunning(false);
    setSecondsLeft(20 * 60);
    setPromptItem({
      taskType: 'task1',
      topic: preset.topic,
      prompt: preset.prompt,
      minWords: 150,
      recommendedMinutes: 20,
      tipsId: preset.tipsId,
    });
    setActiveChartPresetId(preset.id);

    try {
      const pngFile = await svgMarkupToPngFile(preset.svgMarkup, `${preset.id}.png`);
      setChartFile(pngFile);
      setChartPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(pngFile);
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal memuat gambar grafik bawaan.'
      );
    } finally {
      setLoadingPresetChart(false);
    }
  };

  const handleClearChart = () => {
    if (chartPreviewUrl) URL.revokeObjectURL(chartPreviewUrl);
    setActiveChartPresetId(null);
    setChartFile(null);
    setChartPreviewUrl(null);
  };

  const handleEvaluate = async () => {
    if (!essay.trim() || !promptItem) return;
    setEvaluating(true);
    setTimerRunning(false);
    setError(null);

    try {
      const apiKey = getSavedApiKey();
      const formData = new FormData();
      formData.append('taskType', taskType);
      formData.append('prompt', promptItem.prompt);
      formData.append('essay', essay);
      if (taskType === 'task1' && chartFile) {
        formData.append('chartImage', chartFile);
      }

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
        throw new Error(data.error ?? 'Gagal mengevaluasi esai.');
      }

      const id = crypto.randomUUID();
      const spentSeconds = Math.max(10, totalBudgetSeconds - secondsLeft);

      saveWritingSession({
        id,
        createdAt: new Date().toISOString(),
        dateKey: getLocalDateKey(),
        taskType,
        topic: promptItem.topic,
        prompt: promptItem.prompt,
        essay,
        hasChartImage: Boolean(taskType === 'task1' && chartFile),
        durationSeconds: spentSeconds,
        evaluation: data.evaluation,
      });

      router.push(`/writing/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghubungi Gemini AI.');
      setEvaluating(false);
    }
  };

  const hasUnsavedEssay = (timerRunning || wordCount > 10) && !evaluating;
  useSessionGuard(hasUnsavedEssay);

  return (
    <div ref={pageRef} className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              onClick={(e) => {
                if (!confirmLeaveIfActive(hasUnsavedEssay)) {
                  e.preventDefault();
                }
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
              Dashboard
            </Link>
            <span className="hidden h-4 w-px bg-border sm:inline-block" />
            <span className="sticker">
              <FileText className="h-3 w-3" />
              AI Writing Evaluator
            </span>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setTaskType('task1')}
              disabled={evaluating}
              className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                taskType === 'task1'
                  ? 'border-foreground bg-accent text-accent-foreground'
                  : 'border-border bg-background text-muted-foreground hover:text-foreground'
              }`}
            >
              Task 1 (150+ • 20m)
            </button>
            <button
              type="button"
              onClick={() => setTaskType('task2')}
              disabled={evaluating}
              className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                taskType === 'task2'
                  ? 'border-foreground bg-accent text-accent-foreground'
                  : 'border-border bg-background text-muted-foreground hover:text-foreground'
              }`}
            >
              Task 2 (250+ • 40m)
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        <ByokRequiredBanner featureLabel="AI Writing Evaluator" />
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={customTopic}
            onChange={(e) => setCustomTopic(e.target.value)}
            placeholder="Topik opsional (misal: Remote Work, Renewable Energy, Education)..."
            className="flex-1 rounded-xl border border-input bg-card px-3.5 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none"
          />
          <button
            type="button"
            onClick={() => void fetchPrompt(taskType)}
            disabled={loadingPrompt || evaluating}
            className="stamp-btn inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingPrompt ? 'animate-spin' : ''}`} />
            Generate Soal Baru
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-danger/50 bg-danger/10 p-3.5 text-xs font-medium text-danger">
            {error}
          </div>
        )}

        <section className="grid gap-6 lg:grid-cols-12">
          <div className="writing-panel space-y-4 lg:col-span-5">
            <div className="paper paper-ink space-y-3 p-5">
              {loadingPrompt || !promptItem ? (
                <div className="flex items-center justify-center gap-2 py-12 text-xs text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin text-accent-strong" />
                  Menyiapkan soal Writing...
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="sticker">
                      {taskType === 'task1' ? 'Academic Task 1' : 'Writing Task 2'}
                    </span>
                    <span className="text-xs font-semibold text-muted-foreground">
                      {promptItem.topic}
                    </span>
                  </div>
                  <p className="prose-reading text-sm font-medium text-foreground">
                    {promptItem.prompt}
                  </p>

                  {promptItem.tipsId?.length > 0 && (
                    <div className="space-y-1.5 rounded-xl border border-border bg-muted/60 p-3.5">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                        Tips Pengerjaan:
                      </p>
                      <ul className="list-disc space-y-1 pl-4 text-xs text-foreground">
                        {promptItem.tipsId.map((tip, i) => (
                          <li key={i}>{tip}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )}
            </div>

            {taskType === 'task1' && (
              <div className="paper space-y-4 p-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-foreground">
                      Bank Grafik Bawaan Task 1 (6 Siap Pakai)
                    </span>
                    {loadingPresetChart && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-strong" />
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Pilih salah satu grafik resmi di bawah agar soal &amp; gambar PNG langsung terpasang otomatis — siap dinilai Gemini Multimodal tanpa repot cari gambar sendiri.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {WRITING_TASK1_CHARTS.map((preset) => {
                      const active = activeChartPresetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => void handleSelectChartPreset(preset)}
                          disabled={loadingPresetChart || evaluating}
                          className={`rounded-xl border p-2.5 text-left transition disabled:opacity-60 ${
                            active
                              ? 'border-accent-strong bg-accent/25 text-foreground'
                              : 'border-border bg-background text-foreground hover:border-foreground/40 hover:bg-muted/60'
                          }`}
                        >
                          <span className="block text-[10px] font-extrabold uppercase text-skill-writing">
                            {preset.chartType}
                          </span>
                          <span className="mt-0.5 block truncate text-[11px] font-semibold">
                            {preset.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2.5 border-t border-border pt-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-foreground">
                      Preview / Upload Gambar Grafik Sendiri
                    </span>
                    {chartPreviewUrl && (
                      <button
                        type="button"
                        onClick={handleClearChart}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-danger hover:underline"
                      >
                        <Trash2 className="h-3 w-3" />
                        Hapus
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Atau upload gambar PNG/JPG soal Task 1 milik Anda sendiri.
                  </p>

                  {chartPreviewUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={chartPreviewUrl}
                      alt="Preview grafik Task 1"
                      className="max-h-64 w-full rounded-xl border border-border bg-white object-contain p-2"
                    />
                  ) : (
                    <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-input bg-muted/40 p-6 text-center transition hover:border-foreground">
                      <ImagePlus className="h-6 w-6 text-skill-writing" />
                      <span className="text-xs font-semibold text-foreground">
                        Pilih gambar PNG / JPG
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleChartUpload}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="writing-panel paper paper-ink flex flex-col space-y-4 p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-muted px-3 py-1.5 font-mono text-xs font-bold text-foreground tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-skill-writing" />
                  {formatTimer(secondsLeft)}
                </span>
                <button
                  type="button"
                  onClick={() => setTimerRunning((r) => !r)}
                  className="rounded-lg border border-border bg-background p-1.5 text-foreground hover:bg-muted"
                  aria-label={timerRunning ? 'Pause timer' : 'Start timer'}
                >
                  {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setSecondsLeft(totalBudgetSeconds);
                  }}
                  className="rounded-lg border border-border bg-background p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="Reset timer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>

              <div
                className={`rounded-xl border px-3 py-1.5 text-xs font-bold tabular-nums ${
                  wordCount >= minWords
                    ? 'border-accent-strong/40 bg-accent/25 text-foreground'
                    : 'border-streak/40 bg-streak/10 text-streak'
                }`}
              >
                {wordCount} / {minWords}+ kata
              </div>
            </div>

            <textarea
              value={essay}
              onChange={(e) => {
                setEssay(e.target.value);
                if (!timerRunning && e.target.value.length === 1) {
                  setTimerRunning(true);
                }
              }}
              disabled={evaluating}
              rows={15}
              placeholder="Tulis esai IELTS Anda di sini dalam bahasa Inggris..."
              className="prose-reading w-full flex-1 rounded-xl border border-input bg-background p-4 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] text-muted-foreground tabular-nums">
                {wordCount < minWords
                  ? `Kurang ${minWords - wordCount} kata lagi untuk mencapai batas minimum.`
                  : 'Target jumlah kata tercapai! Siap dievaluasi.'}
              </p>

              <button
                type="button"
                onClick={handleEvaluate}
                disabled={!essay.trim() || !promptItem || evaluating}
                className="stamp-btn inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs disabled:opacity-50"
              >
                {evaluating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Mengevaluasi Esai...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Evaluasi Esai dengan Gemini AI
                  </>
                )}
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
