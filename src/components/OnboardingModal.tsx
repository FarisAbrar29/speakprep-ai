'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  ExternalLink,
  KeyRound,
  Loader2,
  Sparkles,
  Target,
  Wifi,
  X,
  XCircle,
} from 'lucide-react';
import {
  getSavedApiKey,
  getStudyGoal,
  saveApiKey,
  saveStudyGoal,
  setOnboardingDone,
} from '@/lib/storage';
import { StudyGoal } from '@/types/ielts';

interface OnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSavedGoal: (goal: StudyGoal) => void;
  onSavedKey: (hasKey: boolean) => void;
}

export function OnboardingModal({
  isOpen,
  onClose,
  onSavedGoal,
  onSavedKey,
}: OnboardingModalProps) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [apiKey, setApiKey] = useState(() => getSavedApiKey());
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(
    null
  );
  const [goal, setGoal] = useState<StudyGoal>(() => getStudyGoal());

  if (!isOpen) return null;

  const finishAndClose = () => {
    setOnboardingDone(true);
    onClose();
  };

  const handleTestKey = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/test-key', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey.trim() ? { 'x-gemini-api-key': apiKey.trim() } : {}),
        },
        body: JSON.stringify({ apiKey: apiKey.trim() }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        latencyMs?: number;
        source?: 'byok' | 'server';
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setTestResult({
          ok: false,
          message: data.error ?? 'Koneksi Gemini belum aktif.',
        });
      } else {
        setTestResult({
          ok: true,
          message: `Siap dipakai (${data.latencyMs ?? 0} ms • ${
            data.source === 'byok' ? 'BYOK Anda' : 'Server Default'
          })`,
        });
      }
    } catch {
      setTestResult({
        ok: false,
        message: 'Tidak dapat menghubungi endpoint uji koneksi.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSaveStep1 = () => {
    saveApiKey(apiKey);
    onSavedKey(Boolean(apiKey.trim()));
    setStep(2);
  };

  const handleSaveStep2 = () => {
    saveStudyGoal(goal);
    onSavedGoal(goal);
    setStep(3);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div className="paper paper-ink w-full max-w-lg bg-card p-6 text-foreground">
        {/* Header */}
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="sticker">
              <Sparkles className="h-3 w-3" />
              Mulai Cepat • Langkah {step}/3
            </span>
          </div>
          <button
            type="button"
            onClick={finishAndClose}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            Lewati <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Stepper dots */}
        <div className="mb-5 grid grid-cols-3 gap-2">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className={`h-1.5 rounded-full transition-colors ${
                step >= n ? 'bg-accent-strong' : 'bg-border'
              }`}
            />
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-accent text-accent-foreground">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h2 className="display-sm text-lg text-foreground">
                  Sambungkan Gemini AI (BYOK)
                </h2>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Web ini memakai Gemini AI untuk menilai Speaking, Writing, TTS, dan 1v1 Talk. Pakai key gratis Anda sendiri supaya kuotanya tidak terbagi dengan user lain.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-muted/55 p-3 text-xs space-y-1.5">
              <p className="font-bold text-foreground">Cara ambil key gratis:</p>
              <p className="text-[11px] text-muted-foreground">
                1) Buka{' '}
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-0.5 font-semibold text-accent-strong hover:underline"
                >
                  Google AI Studio <ExternalLink className="h-3 w-3" />
                </a>{' '}
                → 2) Klik <strong>Create API Key</strong> → 3) Tempel di bawah.
              </p>
            </div>

            <div className="space-y-2">
              <input
                type="password"
                value={apiKey}
                onChange={(e) => {
                  setApiKey(e.target.value);
                  setTestResult(null);
                }}
                placeholder="AIzaSy... (opsional jika server menyediakan default)"
                className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleTestKey()}
                disabled={testing}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-muted px-3 py-1.5 text-xs font-semibold text-foreground hover:brightness-95 disabled:opacity-60"
              >
                {testing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Wifi className="h-3.5 w-3.5 text-accent-strong" />
                )}
                {testing ? 'Menguji...' : 'Test Koneksi Key'}
              </button>

              {testResult && (
                <div
                  className={`flex items-start gap-2 rounded-xl border p-2.5 text-xs ${
                    testResult.ok
                      ? 'border-accent-strong/40 bg-accent/20 text-foreground'
                      : 'border-danger/40 bg-danger/10 text-danger'
                  }`}
                >
                  {testResult.ok ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
                  )}
                  <span>{testResult.message}</span>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handleSaveStep1}
                className="stamp-btn inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs"
              >
                Lanjut Atur Target
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-accent text-accent-foreground">
                <Target className="h-5 w-5" />
              </div>
              <div>
                <h2 className="display-sm text-lg text-foreground">
                  Tentukan Target Band &amp; Rutinitas
                </h2>
                <p className="text-xs text-muted-foreground">
                  Maskot Streak Pet dan saran belajar harian Anda akan menyesuaikan target ini.
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-foreground">Target Band</span>
                <select
                  value={goal.targetBand}
                  onChange={(e) =>
                    setGoal((g) => ({ ...g, targetBand: Number(e.target.value) }))
                  }
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs text-foreground"
                >
                  {[5.5, 6.0, 6.5, 7.0, 7.5, 8.0, 8.5, 9.0].map((b) => (
                    <option key={b} value={b}>
                      Band {b.toFixed(1)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-semibold text-foreground">Tanggal Ujian</span>
                <input
                  type="date"
                  value={goal.examDate}
                  onChange={(e) =>
                    setGoal((g) => ({ ...g, examDate: e.target.value }))
                  }
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs text-foreground"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-semibold text-foreground">Sesi / Hari</span>
                <select
                  value={goal.dailyTargetSessions}
                  onChange={(e) =>
                    setGoal((g) => ({
                      ...g,
                      dailyTargetSessions: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs text-foreground"
                >
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n} sesi / hari
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                Kembali
              </button>
              <button
                type="button"
                onClick={handleSaveStep2}
                className="stamp-btn inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs"
              >
                Lanjut
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-accent text-accent-foreground">
                <Compass className="h-5 w-5" />
              </div>
              <div>
                <h2 className="display-sm text-lg text-foreground">
                  Cek Level Awal Anda?
                </h2>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Tersedia <strong>Placement Mini Test (8 Soal, ~3 Menit)</strong> tanpa memakai token AI untuk memperkirakan level awal Reading, Listening, Writing, dan Speaking Anda.
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  finishAndClose();
                  router.push('/placement');
                }}
                className="stamp-btn flex flex-col items-start gap-1 rounded-xl p-4 text-left"
              >
                <span className="text-xs font-extrabold">
                  Ikuti Placement Mini Test →
                </span>
                <span className="text-[11px] font-medium opacity-85">
                  8 soal singkat + pembahasan instan
                </span>
              </button>

              <button
                type="button"
                onClick={finishAndClose}
                className="flex flex-col items-start gap-1 rounded-xl border border-border bg-muted/60 p-4 text-left hover:bg-muted"
              >
                <span className="text-xs font-bold text-foreground">
                  Langsung ke Dashboard
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Bisa ambil tes penempatan kapan saja nanti
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
