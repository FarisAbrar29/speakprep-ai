'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  Settings,
  ShieldCheck,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/components/AuthSyncProvider';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export function AuthModal() {
  const {
    configured,
    user,
    syncStatus,
    lastSyncedAt,
    syncError,
    isAuthModalOpen,
    closeAuthModal,
    syncNow,
    signOut,
  } = useAuth();

  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  if (!isAuthModalOpen) return null;

  const handleSubmitAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    setSubmitting(true);
    setFeedback(null);

    try {
      if (tab === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        setFeedback({
          ok: true,
          message: 'Berhasil masuk! Data cloud sedang disinkronkan...',
        });
        setTimeout(() => closeAuthModal(), 800);
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              display_name: displayName.trim() || email.trim().split('@')[0],
            },
            emailRedirectTo: `${window.location.origin}/auth/callback`,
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
            setFeedback({
              ok: false,
              message:
                'Akun sudah terdaftar. Silakan pindah ke tab Masuk atau gunakan fitur Lupa password.',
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
          setFeedback({
            ok: false,
            message:
              'Akun sudah terdaftar. Silakan pindah ke tab Masuk atau gunakan fitur Lupa password.',
          });
          return;
        }

        if (data.session) {
          setFeedback({
            ok: true,
            message: 'Akun berhasil dibuat & langsung masuk!',
          });
          setTimeout(() => closeAuthModal(), 900);
        } else {
          setFeedback({
            ok: true,
            message:
              'Pendaftaran berhasil! Cek inbox email Anda untuk verifikasi akun sebelum masuk.',
          });
        }
      }
    } catch (err) {
      setFeedback({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'Autentikasi gagal. Periksa kembali email & password Anda.',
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
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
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

  const userDisplay =
    (user?.user_metadata?.display_name as string | undefined) ||
    (user?.user_metadata?.full_name as string | undefined) ||
    user?.email ||
    'Pengguna SpeakPrep';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="paper paper-ink w-full max-w-md bg-card p-6 text-foreground">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-accent text-accent-foreground">
              {configured ? (
                <Cloud className="h-5 w-5" />
              ) : (
                <CloudOff className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">
                {user
                  ? 'Akun Cloud & Sinkronisasi'
                  : configured
                    ? 'Masuk / Daftar Akun Cloud'
                    : 'Integrasi Supabase Siap'}
              </h2>
              <p className="text-xs text-muted-foreground">
                {user
                  ? 'Progres 4 skill & Vocab tersinkron lintas perangkat'
                  : 'Simpan progres otomatis dengan Supabase Auth + Postgres'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* STATE A: Supabase env vars not configured yet */}
        {!configured ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-muted/60 p-4 text-xs space-y-2.5">
              <p className="font-bold text-foreground">
                Koneksi Supabase tinggal 2 langkah:
              </p>
              <ol className="list-decimal space-y-1.5 pl-4 leading-relaxed text-muted-foreground">
                <li>
                  Isi <code>NEXT_PUBLIC_SUPABASE_URL</code> dan{' '}
                  <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> (atau{' '}
                  <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>) di file{' '}
                  <code>.env.local</code> (lihat template <code>.env.example</code>).
                </li>
                <li>
                  Jalankan isi file <code>supabase/schema.sql</code> di{' '}
                  <strong>SQL Editor</strong> Supabase Dashboard lalu restart dev server.
                </li>
              </ol>
            </div>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Panduan lengkap tersedia di file <code>SUPABASE_SETUP.md</code> di folder proyek. Selama belum diisi, aplikasi tetap berjalan normal dalam Mode Tamu lokal.
            </p>
            <button
              type="button"
              onClick={closeAuthModal}
              className="stamp-btn w-full rounded-xl px-4 py-2.5 text-xs"
            >
              Mengerti
            </button>
          </div>
        ) : user ? (
          /* STATE B: Logged In */
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-muted/55 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-extrabold text-foreground">
                    {userDisplay}
                  </p>
                  {user.email && (
                    <p className="text-xs text-muted-foreground">{user.email}</p>
                  )}
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                    syncStatus === 'syncing'
                      ? 'border-border bg-card text-muted-foreground'
                      : syncStatus === 'error'
                        ? 'border-danger/40 bg-danger/10 text-danger'
                        : 'border-accent-strong/40 bg-accent/25 text-foreground'
                  }`}
                >
                  {syncStatus === 'syncing' ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin" /> Sync...
                    </>
                  ) : syncStatus === 'error' ? (
                    <>
                      <XCircle className="h-3 w-3" /> Error
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3 w-3 text-accent-strong" /> Tersinkron ✓
                    </>
                  )}
                </span>
              </div>

              {lastSyncedAt && (
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  Terakhir sinkron:{' '}
                  {new Date(lastSyncedAt).toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </p>
              )}

              {syncError && (
                <p className="rounded-lg border border-danger/40 bg-danger/10 p-2 text-[11px] text-danger">
                  {syncError}
                </p>
              )}
            </div>

            <div className="flex items-start gap-2 rounded-xl border border-border bg-background p-3 text-[11px] text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" />
              <span>
                Progres Speaking, Writing, Reading, Listening, Vocab, &amp; Target Band sinkron otomatis ke Cloud. API Key Gemini (BYOK) tetap disimpan lokal di browser demi keamanan.
              </span>
            </div>

            <Link
              href="/settings"
              onClick={closeAuthModal}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
            >
              <Settings className="h-3.5 w-3.5 text-muted-foreground" />
              Pengaturan Profil &amp; Password
            </Link>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-danger/40 px-3.5 py-2 text-xs font-bold text-danger hover:bg-danger/10"
              >
                <LogOut className="h-3.5 w-3.5" />
                Keluar Akun
              </button>

              <button
                type="button"
                onClick={() => void syncNow()}
                disabled={syncStatus === 'syncing'}
                className="stamp-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${
                    syncStatus === 'syncing' ? 'animate-spin' : ''
                  }`}
                />
                Sinkronkan Sekarang
              </button>
            </div>
          </div>
        ) : (
          /* STATE C: Logged Out */
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-muted p-1">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setFeedback(null);
                }}
                className={`rounded-lg py-1.5 text-xs font-bold transition ${
                  tab === 'login'
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('register');
                  setFeedback(null);
                }}
                className={`rounded-lg py-1.5 text-xs font-bold transition ${
                  tab === 'register'
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Daftar Akun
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
              <span className="px-2">atau pakai email</span>
              <span className="h-px flex-1 bg-border" />
            </div>

            <form onSubmit={(e) => void handleSubmitAuth(e)} className="space-y-3">
              {tab === 'register' && (
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-foreground">Nama Tampilan</span>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Contoh: Budi Santoso"
                    className="w-full rounded-xl border border-input bg-background px-3.5 py-2 text-sm text-foreground focus:border-ring focus:outline-none"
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
                  className="w-full rounded-xl border border-input bg-background px-3.5 py-2 text-sm text-foreground focus:border-ring focus:outline-none"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-foreground">Password</span>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full rounded-xl border border-input bg-background px-3.5 py-2 text-sm text-foreground focus:border-ring focus:outline-none"
                />
              </label>

              {feedback && (
                <div
                  className={`flex items-start gap-2 rounded-xl border p-2.5 text-xs ${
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
                disabled={submitting}
                className="stamp-btn inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : tab === 'login' ? (
                  <Mail className="h-3.5 w-3.5" />
                ) : (
                  <UserPlus className="h-3.5 w-3.5" />
                )}
                {submitting
                  ? 'Memproses...'
                  : tab === 'login'
                    ? 'Masuk & Sinkronkan'
                    : 'Daftar Akun Gratis'}
              </button>
            </form>

            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Progres yang sudah Anda kerjakan sebagai tamu di perangkat ini akan digabungkan otomatis ke akun Anda saat masuk.{' '}
              <Link
                href="/login"
                onClick={closeAuthModal}
                className="font-semibold text-accent-strong hover:underline"
              >
                Buka halaman masuk penuh →
              </Link>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
