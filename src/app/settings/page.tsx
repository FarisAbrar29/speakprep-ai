'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
  Mail,
  Save,
  ShieldCheck,
  Trash2,
  UserCircle2,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/components/AuthSyncProvider';
import { ThemeToggle } from '@/components/ThemeToggle';
import {
  clearAllLocalPracticeData,
  saveApiKey,
  setActiveApiKeyOwner,
} from '@/lib/storage';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

const DELETE_CONFIRM_TEXT = 'HAPUS AKUN';
const SPEAKING_AUDIO_BUCKET = 'speaking-audio';

type FeedbackState = { ok: boolean; message: string } | null;

export default function SettingsPage() {
  const router = useRouter();
  const { configured, user, loading, refreshUser, openAuthModal } = useAuth();

  const currentDisplayName =
    (user?.user_metadata?.display_name as string | undefined) ||
    (user?.user_metadata?.full_name as string | undefined) ||
    user?.email?.split('@')[0] ||
    '';

  const [draftName, setDraftName] = useState<string | null>(null);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<FeedbackState>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [resetEmailSending, setResetEmailSending] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<FeedbackState>(null);

  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteFeedback, setDeleteFeedback] = useState<FeedbackState>(null);

  const displayNameValue = draftName ?? currentDisplayName;
  const providerLabel =
    user?.app_metadata?.provider === 'google'
      ? 'Google OAuth'
      : 'Email & Password';

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !user) return;

    const cleanName = displayNameValue.trim();
    if (!cleanName) {
      setProfileFeedback({
        ok: false,
        message: 'Nama tampilan tidak boleh kosong.',
      });
      return;
    }

    setProfileSaving(true);
    setProfileFeedback(null);

    try {
      const { error: authErr } = await supabase.auth.updateUser({
        data: { display_name: cleanName },
      });
      if (authErr) throw authErr;

      const { error: profileErr } = await supabase.from('user_profiles').upsert(
        {
          user_id: user.id,
          display_name: cleanName,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );
      if (profileErr) throw profileErr;

      await refreshUser();
      setDraftName(null);
      setProfileFeedback({
        ok: true,
        message: 'Nama tampilan berhasil diperbarui dan disinkronkan ke cloud.',
      });
    } catch (err) {
      setProfileFeedback({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'Gagal menyimpan perubahan profil.',
      });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !user) return;

    if (newPassword.length < 6) {
      setPasswordFeedback({
        ok: false,
        message: 'Password baru minimal terdiri dari 6 karakter.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({
        ok: false,
        message: 'Konfirmasi password tidak cocok.',
      });
      return;
    }

    setPasswordSaving(true);
    setPasswordFeedback(null);

    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) throw error;

      setNewPassword('');
      setConfirmPassword('');
      setPasswordFeedback({
        ok: true,
        message: 'Password akun berhasil diperbarui.',
      });
    } catch (err) {
      setPasswordFeedback({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'Gagal mengganti password. Silakan coba lagi.',
      });
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleSendResetLink = async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !user?.email) return;

    setResetEmailSending(true);
    setPasswordFeedback(null);

    try {
      const resetRedirect = new URL('/auth/callback', window.location.origin);
      resetRedirect.searchParams.set('next', '/reset-password');
      const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
        redirectTo: resetRedirect.toString(),
      });
      if (error) throw error;

      setPasswordFeedback({
        ok: true,
        message: `Tautan reset password telah dikirim ke ${user.email}.`,
      });
    } catch (err) {
      setPasswordFeedback({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'Gagal mengirim email reset password.',
      });
    } finally {
      setResetEmailSending(false);
    }
  };

  const handleDeleteAccount = async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !user) return;
    if (deleteConfirm.trim().toUpperCase() !== DELETE_CONFIRM_TEXT) return;

    setDeleting(true);
    setDeleteFeedback(null);

    try {
      // Best-effort hapus seluruh rekaman audio Speaking milik user di Storage
      try {
        const { data: files } = await supabase.storage
          .from(SPEAKING_AUDIO_BUCKET)
          .list(user.id, { limit: 100 });
        if (files && files.length > 0) {
          const paths = files.map((file) => `${user.id}/${file.name}`);
          await supabase.storage.from(SPEAKING_AUDIO_BUCKET).remove(paths);
        }
      } catch {
        // Abaikan error storage (misal bucket belum dibuat) agar penghapusan akun tetap lanjut
      }

      const { error } = await supabase.rpc('delete_own_account');
      if (error) {
        const code = (error as { code?: string }).code ?? '';
        const msg = error.message ?? '';
        if (
          code === 'PGRST202' ||
          code === '42883' ||
          msg.toLowerCase().includes('could not find the function')
        ) {
          throw new Error(
            'Fungsi database delete_own_account belum dipasang di Supabase. Jalankan isi file supabase/account_delete.sql di Supabase Dashboard → SQL Editor terlebih dahulu.'
          );
        }
        throw error;
      }

      saveApiKey('');
      setActiveApiKeyOwner(null);
      clearAllLocalPracticeData();
      await supabase.auth.signOut();
      router.replace('/login');
      router.refresh();
    } catch (err) {
      setDeleteFeedback({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'Gagal menghapus akun. Silakan coba lagi.',
      });
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Kembali ke Dashboard</span>
              <span className="sm:hidden">Kembali</span>
            </Link>
            <div className="min-w-0">
              <h1 className="font-display truncate text-base font-extrabold text-foreground sm:text-lg">
                Pengaturan Akun &amp; Profil
              </h1>
              <p className="truncate text-[11px] text-muted-foreground">
                Kelola nama tampilan, keamanan password, dan akun cloud
              </p>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
        {loading ? (
          <div className="paper flex items-center justify-center gap-2 p-8 text-xs font-semibold text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Memuat data akun...
          </div>
        ) : !configured || !user ? (
          <section className="paper paper-ink p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-muted text-foreground">
                <UserCircle2 className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-extrabold text-foreground">
                  {configured
                    ? 'Anda Belum Masuk ke Akun Cloud'
                    : 'Supabase Belum Dikonfigurasi'}
                </h2>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {configured
                    ? 'Silakan masuk terlebih dahulu untuk mengubah profil, password, atau mengelola akun cloud Anda.'
                    : 'Tambahkan kredensial Supabase di .env.local untuk mengaktifkan fitur akun dan pengaturan profil.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {configured && (
                <button
                  type="button"
                  onClick={openAuthModal}
                  className="stamp-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs"
                >
                  Masuk / Daftar
                </button>
              )}
              <Link
                href="/"
                className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted"
              >
                Kembali ke Dashboard
              </Link>
            </div>
          </section>
        ) : (
          <>
            {/* Card 1: Profile */}
            <section className="paper paper-ink p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-foreground/30 bg-accent/25 text-accent-strong">
                    <UserCircle2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-extrabold text-foreground">
                      Profil Pengguna
                    </h2>
                    <p className="text-[11px] text-muted-foreground">
                      Ditampilkan di Sidebar dan tersinkron ke tabel profil cloud
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted px-2.5 py-1 text-[11px] font-bold text-foreground">
                  <ShieldCheck className="h-3.5 w-3.5 text-accent-strong" />
                  {providerLabel}
                </span>
              </div>

              <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-3.5">
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-foreground">Email Akun</span>
                    <input
                      type="email"
                      value={user.email ?? ''}
                      readOnly
                      disabled
                      className="w-full rounded-xl border border-border bg-muted/60 px-3.5 py-2.5 text-sm text-muted-foreground"
                    />
                  </label>
                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-foreground">
                      Nama Tampilan
                    </span>
                    <input
                      type="text"
                      required
                      value={displayNameValue}
                      onChange={(e) => setDraftName(e.target.value)}
                      placeholder="Contoh: Faris Abrar"
                      className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground focus:border-ring focus:outline-none"
                    />
                  </label>
                </div>

                {profileFeedback && (
                  <div
                    className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
                      profileFeedback.ok
                        ? 'border-accent-strong/40 bg-accent/20 text-foreground'
                        : 'border-danger/40 bg-danger/10 text-danger'
                    }`}
                  >
                    {profileFeedback.ok ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
                    )}
                    <span>{profileFeedback.message}</span>
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="stamp-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs disabled:opacity-60"
                  >
                    {profileSaving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    {profileSaving ? 'Menyimpan...' : 'Simpan Nama Profil'}
                  </button>
                </div>
              </form>
            </section>

            {/* Card 2: Security & Password */}
            <section className="paper paper-ink p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-foreground/30 bg-skill-reading/15 text-skill-reading">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-foreground">
                    Keamanan &amp; Ubah Password
                  </h2>
                  <p className="text-[11px] text-muted-foreground">
                    Perbarui password langsung atau kirim tautan reset ke email Anda
                  </p>
                </div>
              </div>

              <form onSubmit={(e) => void handleChangePassword(e)} className="space-y-3.5">
                <div className="grid gap-3.5 sm:grid-cols-2">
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
                      className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground focus:border-ring focus:outline-none"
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
                      className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground focus:border-ring focus:outline-none"
                    />
                  </label>
                </div>

                {passwordFeedback && (
                  <div
                    className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
                      passwordFeedback.ok
                        ? 'border-accent-strong/40 bg-accent/20 text-foreground'
                        : 'border-danger/40 bg-danger/10 text-danger'
                    }`}
                  >
                    {passwordFeedback.ok ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
                    )}
                    <span>{passwordFeedback.message}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  {user.email ? (
                    <button
                      type="button"
                      onClick={() => void handleSendResetLink()}
                      disabled={resetEmailSending}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-60"
                    >
                      {resetEmailSending ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Mail className="h-3.5 w-3.5" />
                      )}
                      Kirim Tautan Reset ke Email
                    </button>
                  ) : (
                    <span />
                  )}

                  <button
                    type="submit"
                    disabled={passwordSaving}
                    className="stamp-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs disabled:opacity-60"
                  >
                    {passwordSaving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <KeyRound className="h-3.5 w-3.5" />
                    )}
                    {passwordSaving ? 'Memperbarui...' : 'Ubah Password'}
                  </button>
                </div>
              </form>
            </section>

            {/* Card 3: Danger Zone */}
            <section className="rounded-2xl border border-danger/40 bg-danger/5 p-6 space-y-4">
              <div className="flex items-start gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-danger/40 bg-danger/10 text-danger">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-sm font-extrabold text-danger">
                    Zona Berbahaya — Hapus Akun Permanen
                  </h2>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Tindakan ini tidak dapat dibatalkan. Data berikut akan dihapus permanen:
                  </p>
                  <ul className="list-disc space-y-0.5 pl-4 text-xs text-muted-foreground">
                    <li>Akun autentikasi Supabase Anda</li>
                    <li>Seluruh riwayat Speaking, Writing, Reading, dan Listening</li>
                    <li>Vocab Deck, progres SRS, serta target belajar</li>
                    <li>Rekaman audio Speaking di cloud Storage dan cache lokal browser</li>
                  </ul>
                </div>
              </div>

              <div className="space-y-3">
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-foreground">
                    Ketik <code className="rounded bg-danger/15 px-1.5 py-0.5 font-bold text-danger">{DELETE_CONFIRM_TEXT}</code> untuk mengonfirmasi:
                  </span>
                  <input
                    type="text"
                    value={deleteConfirm}
                    onChange={(e) => setDeleteConfirm(e.target.value)}
                    placeholder={DELETE_CONFIRM_TEXT}
                    className="w-full rounded-xl border border-danger/40 bg-background px-3.5 py-2.5 text-sm text-foreground focus:border-danger focus:outline-none"
                  />
                </label>

                {deleteFeedback && (
                  <div className="flex items-start gap-2 rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{deleteFeedback.message}</span>
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={
                      deleting ||
                      deleteConfirm.trim().toUpperCase() !== DELETE_CONFIRM_TEXT
                    }
                    onClick={() => void handleDeleteAccount()}
                    className="inline-flex items-center gap-2 rounded-xl border border-danger bg-danger px-4 py-2 text-xs font-bold text-white transition hover:brightness-95 disabled:opacity-50"
                  >
                    {deleting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    {deleting ? 'Menghapus Akun...' : 'Hapus Akun Permanen'}
                  </button>
                </div>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
