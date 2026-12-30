'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  Cloud,
  CloudOff,
  Loader2,
  Lock,
  Mail,
  Mic,
  ShieldCheck,
  Sparkles,
  UserPlus,
  XCircle,
} from 'lucide-react';
import {
  FieldJournalCaptcha,
  isTurnstileConfigured,
  type CaptchaVerificationState,
} from '@/components/FieldJournalCaptcha';
import { ThemeToggle } from '@/components/ThemeToggle';
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from '@/lib/supabase/client';

function getSafeNext(raw: string | null): string {
  if (raw && raw.startsWith('/') && !raw.startsWith('//')) {
    return raw;
  }
  return '/';
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const configured = isSupabaseConfigured();
  const safeNext = useMemo(() => getSafeNext(searchParams.get('next')), [searchParams]);
  const urlError = searchParams.get('error');

  const [tab, setTab] = useState<'login' | 'register' | 'forgot'>(() =>
    searchParams.get('tab') === 'register' ? 'register' : 'login'
  );
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const [captchaState, setCaptchaState] = useState<CaptchaVerificationState>({
    humanPassed: false,
    turnstileToken: null,
  });
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(() => (urlError ? { ok: false, message: urlError } : null));

  const captchaReady =
    captchaState.humanPassed &&
    (!isTurnstileConfigured || Boolean(captchaState.turnstileToken));

  const resetCaptcha = () => {
    setCaptchaState({ humanPassed: false, turnstileToken: null });
    setCaptchaResetKey((k) => k + 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    if (!captchaReady) {
      setFeedback({
        ok: false,
        message: isTurnstileConfigured
          ? 'Selesaikan geser stempel jurnal dan verifikasi Cloudflare Turnstile terlebih dahulu.'
          : 'Geser stempel jurnal ke kanan sampai penuh sebelum melanjutkan.',
      });
      return;
    }

    const captchaToken = captchaState.turnstileToken ?? undefined;

    setSubmitting(true);
    setFeedback(null);

    try {
      if (tab === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
          options: captchaToken ? { captchaToken } : undefined,
        });
        if (error) throw error;
        setFeedback({
          ok: true,
          message: 'Berhasil masuk! Membuka jurnal IELTS Anda...',
        });
        router.replace(safeNext);
        router.refresh();
      } else if (tab === 'forgot') {
        const resetRedirect = new URL('/auth/callback', window.location.origin);
        resetRedirect.searchParams.set('next', '/reset-password');
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: resetRedirect.toString(),
          ...(captchaToken ? { captchaToken } : {}),
        });
        if (error) throw error;
        resetCaptcha();
        setFeedback({
          ok: true,
          message:
            'Tautan reset password sudah dikirim ke email Anda. Cek inbox atau folder spam, lalu klik tautan tersebut untuk membuat password baru.',
        });
      } else {
        const callbackUrl = new URL('/auth/callback', window.location.origin);
        if (safeNext !== '/') {
          callbackUrl.searchParams.set('next', safeNext);
        }

        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              display_name: displayName.trim() || email.trim().split('@')[0],
            },
            emailRedirectTo: callbackUrl.toString(),
            ...(captchaToken ? { captchaToken } : {}),
          },
        });
        if (error) {
          const errCode = (error as { code?: string }).code ?? '';
          const errMsg = error.message.toLowerCase();
          if (
            errCode === 'user_already_exists' ||
            errMsg.includes('already registered') ||
            errMsg.includes('already exists')
          ) {
            resetCaptcha();
            setFeedback({
              ok: false,
              message:
                'Akun sudah terdaftar. Silakan pindah ke tab Masuk Akun atau gunakan fitur "Lupa password?".',
            });
            return;
          }
          throw error;
        }

        if (
          data.user &&
          Array.isArray(data.user.identities) &&
          data.user.identities.length === 0
        ) {
          resetCaptcha();
          setFeedback({
            ok: false,
            message:
              'Akun sudah terdaftar. Silakan pindah ke tab Masuk Akun atau gunakan fitur "Lupa password?".',
          });
          return;
        }

        if (data.session) {
          setFeedback({
            ok: true,
            message: 'Akun berhasil dibuat! Membuka Dashboard...',
          });
          router.replace(safeNext);
          router.refresh();
        } else {
          resetCaptcha();
          setFeedback({
            ok: true,
            message:
              'Pendaftaran berhasil! Cek inbox email Anda dan klik tautan verifikasi sebelum masuk.',
          });
        }
      }
    } catch (err) {
      resetCaptcha();
      setFeedback({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'Autentikasi gagal. Periksa kembali email dan password Anda.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      const callbackUrl = new URL('/auth/callback', window.location.origin);
      if (safeNext !== '/') {
        callbackUrl.searchParams.set('next', safeNext);
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: callbackUrl.toString(),
        },
      });
      if (error) throw error;
    } catch (err) {
      setFeedback({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'Gagal memulai login Google. Pastikan provider Google aktif di Supabase.',
      });
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/welcome" className="flex items-center gap-2.5 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-foreground/75 bg-accent text-accent-foreground shadow-[2px_2px_0_0_var(--ink-shadow)] transition-transform group-hover:-translate-y-0.5">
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
          <div className="flex items-center gap-2.5">
            <Link
              href="/welcome"
              className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition hover:bg-muted"
            >
              Tentang Fitur
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:items-center">
        {/* Left Pitch */}
        <section className="space-y-5 lg:col-span-6">
          <span className="sticker">
            <Sparkles className="h-3 w-3" />
            4 Skill IELTS • Cloud Sync • BYOK Aman
          </span>
          <h1 className="display text-3xl text-foreground sm:text-4xl">
            Masuk ke <span className="hl">Jurnal IELTS</span> Anda di Semua Perangkat
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Simulasi Speaking, AI Writing Evaluator, Reading &amp; Listening Lab, 1v1 AI Talk, serta Vocab Deck Anda akan tersinkron otomatis ke akun pribadi melalui Supabase Postgres.
          </p>

          <div className="space-y-2.5 rounded-2xl border border-border bg-card p-4 text-xs">
            <div className="flex items-start gap-2.5">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" />
              <div>
                <p className="font-bold text-foreground">Protected Routes Aktif</p>
                <p className="text-muted-foreground">
                  Halaman latihan diverifikasi via <code>getClaims()</code> dan Row Level Security Postgres agar data tiap pengguna terisolasi.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" />
              <div>
                <p className="font-bold text-foreground">API Key BYOK Tetap Lokal</p>
                <p className="text-muted-foreground">
                  Token Gemini Anda tidak disimpan di server cloud, hanya dipakai langsung dari browser Anda.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Right Auth Card */}
        <section className="paper paper-ink p-6 lg:col-span-6">
          {!configured ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-muted text-foreground">
                  <CloudOff className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-foreground">
                    Supabase Belum Dikonfigurasi di .env.local
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Tambahkan kredensial proyek Anda untuk mengaktifkan login
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-muted/60 p-4 text-xs space-y-2">
                <p className="font-bold text-foreground">Langkah aktivasi:</p>
                <ol className="list-decimal space-y-1.5 pl-4 text-muted-foreground">
                  <li>
                    Buka Supabase Dashboard → klik <strong>Connect</strong> /{' '}
                    <strong>API Keys</strong>.
                  </li>
                  <li>
                    Isi <code>NEXT_PUBLIC_SUPABASE_URL</code> dan{' '}
                    <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> (atau{' '}
                    <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>) di{' '}
                    <code>.env.local</code>.
                  </li>
                  <li>Restart dev server (<code>npm run dev</code>).</li>
                </ol>
              </div>

              <Link
                href="/"
                className="stamp-btn inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs"
              >
                <ArrowLeft className="h-4 w-4" />
                Lanjutkan dalam Mode Tamu Lokal
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {tab === 'forgot' ? (
                <div className="space-y-1">
                  <h2 className="text-base font-extrabold text-foreground">
                    Reset Password
                  </h2>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Masukkan email akun Anda. Kami akan mengirimkan tautan untuk membuat password baru.
                  </p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-muted p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setTab('login');
                        setFeedback(null);
                        resetCaptcha();
                      }}
                      className={`rounded-lg py-2 text-xs font-bold transition ${
                        tab === 'login'
                          ? 'bg-card text-foreground shadow-sm'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      Masuk Akun
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTab('register');
                        setFeedback(null);
                        resetCaptcha();
                      }}
                      className={`rounded-lg py-2 text-xs font-bold transition ${
                        tab === 'register'
                          ? 'bg-card text-foreground shadow-sm'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      Daftar Baru
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleGoogleLogin()}
                    disabled={submitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-xs font-bold text-foreground hover:bg-muted disabled:opacity-60"
                  >
                    <Cloud className="h-4 w-4 text-skill-reading" />
                    Lanjutkan dengan Google
                  </button>

                  <div className="relative flex items-center justify-center text-[10px] uppercase tracking-wider text-muted-foreground">
                    <span className="h-px flex-1 bg-border" />
                    <span className="px-2">atau email</span>
                    <span className="h-px flex-1 bg-border" />
                  </div>
                </>
              )}

              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
                {tab === 'register' && (
                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-foreground">
                      Nama Tampilan
                    </span>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Contoh: Faris Abrar"
                      className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground focus:border-ring focus:outline-none"
                    />
                  </label>
                )}

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-foreground">Email</span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground focus:border-ring focus:outline-none"
                  />
                </label>

                {tab !== 'forgot' && (
                  <div className="space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="login-password" className="font-semibold text-foreground">
                        Password
                      </label>
                      {tab === 'login' && (
                        <button
                          type="button"
                          onClick={() => {
                            setTab('forgot');
                            setFeedback(null);
                            resetCaptcha();
                          }}
                          className="text-[11px] font-semibold text-accent-strong hover:underline"
                        >
                          Lupa password?
                        </button>
                      )}
                    </div>
                    <input
                      id="login-password"
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground focus:border-ring focus:outline-none"
                    />
                  </div>
                )}

                <FieldJournalCaptcha
                  key={captchaResetKey}
                  onVerifyChange={setCaptchaState}
                />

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

                <button
                  type="submit"
                  disabled={submitting || !captchaReady}
                  className="stamp-btn inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : tab === 'register' ? (
                    <UserPlus className="h-3.5 w-3.5" />
                  ) : (
                    <Mail className="h-3.5 w-3.5" />
                  )}
                  {submitting
                    ? 'Memproses...'
                    : tab === 'login'
                      ? 'Masuk & Sinkronkan'
                      : tab === 'forgot'
                        ? 'Kirim Tautan Reset'
                        : 'Daftar Akun Gratis'}
                </button>

                {tab === 'forgot' && (
                  <button
                    type="button"
                    onClick={() => {
                      setTab('login');
                      setFeedback(null);
                      resetCaptcha();
                    }}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Kembali ke Masuk Akun
                  </button>
                )}
              </form>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
          Memuat halaman masuk...
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
