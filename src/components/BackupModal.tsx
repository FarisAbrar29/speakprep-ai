'use client';

import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  HardDriveDownload,
  ShieldCheck,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import {
  downloadBackupJson,
  importBackupPayload,
} from '@/lib/storage';

interface BackupCounts {
  speaking: number;
  writing: number;
  reading: number;
  listening: number;
  vocab: number;
}

interface BackupModalProps {
  isOpen: boolean;
  onClose: () => void;
  counts: BackupCounts;
  onImported: () => void;
}

export function BackupModal({
  isOpen,
  onClose,
  counts,
  onImported,
}: BackupModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [status, setStatus] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatus(null);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const { importedCounts } = importBackupPayload(parsed, importMode);
      onImported();
      setStatus({
        ok: true,
        message: `Berhasil ${
          importMode === 'merge' ? 'menggabungkan' : 'memulihkan'
        }: ${importedCounts.speaking} Speaking, ${importedCounts.writing} Writing, ${importedCounts.reading} Reading, ${importedCounts.listening} Listening, dan ${importedCounts.vocab} kartu Vocab.`,
      });
    } catch (err) {
      setStatus({
        ok: false,
        message:
          err instanceof Error ? err.message : 'Gagal membaca file backup JSON.',
      });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="paper paper-ink w-full max-w-lg bg-card p-6 text-foreground">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-accent text-accent-foreground">
              <HardDriveDownload className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">
                Backup &amp; Pindah Perangkat
              </h2>
              <p className="text-xs text-muted-foreground">
                Simpan progres jurnal Anda ke file .json atau muat di HP/Laptop lain
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Export Section */}
          <div className="rounded-xl border border-border bg-muted/55 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-foreground">
                1. Ekspor Data Jurnal
              </h3>
              <span className="inline-flex items-center gap-1 rounded-md border border-accent-strong/40 bg-accent/20 px-2 py-0.5 text-[10px] font-bold text-foreground">
                <ShieldCheck className="h-3 w-3 text-accent-strong" />
                API Key tidak ikut diekspor
              </span>
            </div>

            <div className="grid grid-cols-5 gap-2 text-center text-[11px] tabular-nums">
              {[
                { label: 'Speaking', val: counts.speaking },
                { label: 'Writing', val: counts.writing },
                { label: 'Reading', val: counts.reading },
                { label: 'Listening', val: counts.listening },
                { label: 'Vocab', val: counts.vocab },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-lg border border-border bg-card px-2 py-1.5"
                >
                  <p className="text-sm font-extrabold text-foreground">{item.val}</p>
                  <p className="text-[10px] text-muted-foreground">{item.label}</p>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                downloadBackupJson();
                setStatus({
                  ok: true,
                  message: 'File backup (.json) berhasil diunduh ke perangkat Anda.',
                });
              }}
              className="stamp-btn inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs"
            >
              <Download className="h-4 w-4" />
              Unduh File Backup (.json)
            </button>
          </div>

          {/* Import Section */}
          <div className="rounded-xl border border-border bg-muted/55 p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wide text-foreground">
              2. Impor / Pulihkan Data
            </h3>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setImportMode('merge')}
                className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                  importMode === 'merge'
                    ? 'border-foreground bg-accent/25 font-bold text-foreground'
                    : 'border-border bg-card text-muted-foreground hover:text-foreground'
                }`}
              >
                <p>Gabungkan (Merge)</p>
                <p className="text-[10px] font-normal text-muted-foreground">
                  Aman, data lama tetap ada
                </p>
              </button>
              <button
                type="button"
                onClick={() => setImportMode('replace')}
                className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                  importMode === 'replace'
                    ? 'border-danger/60 bg-danger/10 font-bold text-danger'
                    : 'border-border bg-card text-muted-foreground hover:text-foreground'
                }`}
              >
                <p>Timpa Semua (Replace)</p>
                <p className="text-[10px] font-normal text-muted-foreground">
                  Ganti seluruh data lokal
                </p>
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-bold text-foreground hover:bg-muted"
            >
              <Upload className="h-4 w-4 text-skill-reading" />
              Pilih File Backup (.json)
            </button>
          </div>

          {status && (
            <div
              className={`flex items-start gap-2 rounded-xl border p-3 text-xs font-medium ${
                status.ok
                  ? 'border-accent-strong/40 bg-accent/20 text-foreground'
                  : 'border-danger/40 bg-danger/10 text-danger'
              }`}
            >
              {status.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
              )}
              <span>{status.message}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
