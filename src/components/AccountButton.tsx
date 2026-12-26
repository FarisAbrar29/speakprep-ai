'use client';

import { Cloud, CloudOff, Loader2, LogIn } from 'lucide-react';
import { useAuth } from '@/components/AuthSyncProvider';

interface AccountButtonProps {
  fullWidth?: boolean;
}

export function AccountButton({ fullWidth = false }: AccountButtonProps) {
  const { configured, user, loading, syncStatus, openAuthModal } = useAuth();

  if (!configured) {
    return (
      <button
        type="button"
        onClick={openAuthModal}
        title="Setup Sinkronisasi Cloud Supabase"
        className={
          fullWidth
            ? 'flex w-full items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2.5 text-xs font-semibold text-muted-foreground transition hover:bg-muted hover:text-foreground'
            : 'inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-2.5 py-2 text-xs font-semibold text-muted-foreground transition hover:bg-muted hover:text-foreground'
        }
      >
        <span className="inline-flex items-center gap-2">
          <CloudOff className="h-3.5 w-3.5" />
          <span className={fullWidth ? '' : 'hidden sm:inline'}>Setup Cloud</span>
        </span>
        {fullWidth && (
          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-bold">
            Lokal
          </span>
        )}
      </button>
    );
  }

  if (loading) {
    return (
      <button
        type="button"
        disabled
        className={
          fullWidth
            ? 'flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-3 py-2.5 text-xs font-semibold text-muted-foreground'
            : 'inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-2.5 py-2 text-xs font-semibold text-muted-foreground'
        }
      >
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        {fullWidth && <span>Memuat akun...</span>}
      </button>
    );
  }

  if (user) {
    const shortName =
      (user.user_metadata?.display_name as string | undefined) ||
      (user.user_metadata?.full_name as string | undefined) ||
      user.email?.split('@')[0] ||
      'Akun';

    return (
      <button
        type="button"
        onClick={openAuthModal}
        title="Akun Cloud & Status Sinkronisasi"
        className={
          fullWidth
            ? 'flex w-full items-center justify-between gap-2 rounded-xl border border-accent-strong bg-accent/20 px-3 py-2.5 text-xs font-bold text-foreground transition hover:brightness-95'
            : 'inline-flex items-center gap-1.5 rounded-xl border border-accent-strong bg-accent/20 px-2.5 py-2 text-xs font-bold text-foreground transition hover:brightness-95'
        }
      >
        <span className="inline-flex min-w-0 items-center gap-2">
          {syncStatus === 'syncing' ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-accent-strong" />
          ) : (
            <Cloud className="h-3.5 w-3.5 shrink-0 text-accent-strong" />
          )}
          <span className={fullWidth ? 'truncate' : 'max-w-[90px] truncate'}>
            {shortName}
          </span>
        </span>
        {fullWidth && (
          <span className="shrink-0 rounded bg-accent px-1.5 py-0.5 text-[10px] font-extrabold text-accent-foreground">
            {syncStatus === 'syncing' ? 'Sync...' : 'Cloud'}
          </span>
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={openAuthModal}
      className={
        fullWidth
          ? 'flex w-full items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2.5 text-xs font-semibold text-foreground transition hover:bg-muted'
          : 'inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-2.5 py-2 text-xs font-semibold text-foreground transition hover:bg-muted'
      }
    >
      <span className="inline-flex items-center gap-2">
        <LogIn className="h-3.5 w-3.5 text-accent-strong" />
        <span>Masuk / Daftar</span>
      </span>
      {fullWidth && (
        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">
          Tamu
        </span>
      )}
    </button>
  );
}
