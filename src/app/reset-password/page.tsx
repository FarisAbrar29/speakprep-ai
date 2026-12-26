'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
  Mic,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from '@/lib/supabase/client';

export default function ResetPasswordPage() {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [checking, setChecking] = useState(configured);
  const [hasSession, setHasSession] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    let mounted = true;

    void supabase.auth
      .getUser()
      .then(({ data, error }) => {
        if (!mounted) return;
        setHasSession(!error && Boolean(data.user));
        setChecking(false);
      })
      .catch(() => {
        if (mounted) {
          setHasSession(false);
          setChecking(false);
        }
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (
        event === 'PASSWORD_RECOVERY' ||
        event === 'SIGNED_IN' ||
        event === 'INITIAL_SESSION'
      ) {
        setHasSession(Boolean(session?.user));
        setChecking(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    if (newPassword.length < 6) {
      setFeedback({
        ok: false,
        message: 'Password baru minimal terdiri dari 6 karakter.',
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setFeedback({
        ok: false,
        message: 'Konfirmasi password tidak cocok. Silakan periksa kembali.',
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);

    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) throw error;

      setSuccess(true);
      setNewPassword('');
      setConfirmPassword('');
      setFeedback({
        ok: true,
        message: 'Password baru berhasil disimpan! Mengalihkan ke Dashboard...',
      });
      setTimeout(() => {
        router.replace('/');
        router.refresh();
      }, 1200);
    } catch (err) {
      setFeedback({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'Gagal memperbarui password. Silakan minta tautan reset baru.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-foreground/75 bg-accent text-accent-foreground shadow-[2px_2px_0_0_var(--ink-shadow)]">
              <Mic className="h-5 w-5" />
            </div>
            <div>
              <span className="font-display text-base font-extrabold tracking-tight text-foreground">
                SpeakPrep AI
              </span>
              <p className="text-[11px] font-medium text-muted-foreground">
                4-Skill IELTS Field Journal
              </p>
            </div>
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto flex max-w-md flex-col justify-center px-4 py-12 sm:px-6">
        <section className="paper paper-ink p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-foreground/30 bg-accent/25 text-accent-strong">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-foreground">
                Atur Password Baru
              </h1>
              <p className="text-xs text-muted-foreground">
                Amankan kembali akses jurnal IELTS Anda
              </p>
            </div>
          </div>

          {checking ? (
            <div className="flex items-center justify-center gap-2 rounded-xl border border-border bg-muted/50 px-4 py-8 text-xs font-semibold text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Memverifikasi sesi pemulihan akun...
            </div>
          ) : !configured || !hasSession ? (
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 rounded-xl border border-danger/40 bg-danger/10 p-3.5 text-xs text-danger">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="space-y-1">
                  <p className="font-bold">Tautan Reset Tidak Valid atau Kedaluwarsa</p>
                  <p className="leading-relaxed">
                    {configured
                      ? 'Sesi pemulihan password tidak ditemukan. Silakan kembali ke halaman masuk dan kirim ulang tautan reset password dari menu "Lupa password?".'
                      : 'Supabase belum dikonfigurasi di .env.local.'}
                  </p>
                </div>
              </div>
              <Link
                href="/login"
                className="stamp-btn inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Kembali ke Halaman Masuk
              </Link>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-foreground">
                  Password Baru
                </span>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  disabled={submitting || success}
                  className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground focus:border-ring focus:outline-none disabled:opacity-60"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-foreground">
                  Konfirmasi Password Baru
                </span>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi password baru"
                  disabled={submitting || success}
                  className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground focus:border-ring focus:outline-none disabled:opacity-60"
                />
              </label>

              {feedback && (
                <div
                  className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
                    feedback.ok
                      ? 'border-accent-strong/40 bg-accent/20 text-foreground'
                      : 'border-danger/40 bg-danger/10 text-danger'
                  }`}
                >
                  {feedback.ok ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
                  )}
                  <span>{feedback.message}</span>
                </div>
              )}

              {success ? (
                <Link
                  href="/"
                  className="stamp-btn inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs"
                >
                  Buka Dashboard
                </Link>
              ) : (
                <button
                  type="submit"
                  disabled={submitting}
                  className="stamp-btn inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <KeyRound className="h-3.5 w-3.5" />
                  )}
                  {submitting ? 'Menyimpan...' : 'Simpan Password Baru'}
                </button>
              )}
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
