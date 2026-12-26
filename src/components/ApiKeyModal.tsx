'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Loader2,
  Trash2,
  Wifi,
  X,
  XCircle,
} from 'lucide-react';
import { getSavedApiKey, saveApiKey } from '@/lib/storage';

interface ApiKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (hasKey: boolean) => void;
}

export function ApiKeyModal({ isOpen, onClose, onSaved }: ApiKeyModalProps) {
  if (!isOpen) return null;
  return <ApiKeyModalContent onClose={onClose} onSaved={onSaved} />;
}

function ApiKeyModalContent({
  onClose,
  onSaved,
}: Omit<ApiKeyModalProps, 'isOpen'>) {
  const [value, setValue] = useState(() => getSavedApiKey());
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveApiKey(value);
    onSaved(Boolean(value.trim()));
    onClose();
  };

  const handleClear = () => {
    setValue('');
    saveApiKey('');
    setTestResult(null);
    onSaved(false);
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
          ...(value.trim() ? { 'x-gemini-api-key': value.trim() } : {}),
        },
        body: JSON.stringify({ apiKey: value.trim() }),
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
          message: data.error ?? 'API Key gagal terhubung ke Gemini.',
        });
      } else {
        setTestResult({
          ok: true,
          message: `Koneksi aktif (${data.latencyMs ?? 0} ms • ${
            data.source === 'byok' ? 'Key BYOK Anda' : 'Key Default Server'
          })`,
        });
      }
    } catch {
      setTestResult({
        ok: false,
        message: 'Gagal menghubungi server pengujian. Periksa koneksi internet Anda.',
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="paper paper-ink w-full max-w-md bg-card p-6 text-foreground">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-accent text-accent-foreground">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">
                Gemini API Key (BYOK)
              </h2>
              <p className="text-xs text-muted-foreground">
                Pakai kuota gratis Google AI Studio milik Anda sendiri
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

        <div className="mb-4 rounded-xl border border-border bg-muted/60 p-3 text-xs">
          <p className="font-bold text-foreground">Panduan 3 Langkah (Gratis):</p>
          <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-[11px] leading-relaxed text-muted-foreground">
            <li>
              Buka{' '}
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-0.5 font-semibold text-accent-strong hover:underline"
              >
                Google AI Studio <ExternalLink className="h-3 w-3" />
              </a>{' '}
              lalu login akun Google.
            </li>
            <li>
              Klik <strong>Create API Key</strong> dan salin tokennya (<code>AIza...</code>).
            </li>
            <li>Tempel di kolom bawah, klik Test Koneksi, lalu Simpan.</li>
          </ol>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-2">
            <label
              htmlFor="gemini-key"
              className="block text-xs font-semibold text-foreground"
            >
              API Key Anda (disimpan lokal hanya di browser ini)
            </label>
            <input
              id="gemini-key"
              type="password"
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setTestResult(null);
              }}
              placeholder="AIzaSy..."
              className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none"
            />

            <div className="flex items-center justify-between gap-2 pt-1">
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
                {testing ? 'Menguji Koneksi...' : 'Test Koneksi Key'}
              </button>
              <span className="text-[11px] text-muted-foreground">
                Kosongkan = pakai key server
              </span>
            </div>

            {testResult && (
              <div
                className={`flex items-start gap-2 rounded-xl border p-2.5 text-xs font-medium ${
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

          <div className="flex items-center justify-between gap-2 pt-2">
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-danger"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hapus Key
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                Batal
              </button>
              <button
                type="submit"
                className="stamp-btn rounded-xl px-4 py-2 text-xs"
              >
                Simpan Key
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
