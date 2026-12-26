'use client';

import { useState } from 'react';
import {
  Bug,
  CheckCircle2,
  Lightbulb,
  Loader2,
  MessageSquarePlus,
  Send,
  Sparkles,
  Star,
  X,
  XCircle,
} from 'lucide-react';

type FeedbackCategory = 'bug' | 'feature' | 'ux' | 'other';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CATEGORY_OPTIONS: {
  value: FeedbackCategory;
  label: string;
  icon: typeof Bug;
}[] = [
  { value: 'bug', label: 'Lapor Bug', icon: Bug },
  { value: 'feature', label: 'Saran Fitur', icon: Lightbulb },
  { value: 'ux', label: 'Tampilan / UX', icon: Sparkles },
  { value: 'other', label: 'Lainnya', icon: MessageSquarePlus },
];

export function FeedbackModal({ isOpen, onClose }: FeedbackModalProps) {
  if (!isOpen) return null;
  return <FeedbackModalContent onClose={onClose} />;
}

function FeedbackModalContent({ onClose }: { onClose: () => void }) {
  const [category, setCategory] = useState<FeedbackCategory>('bug');
  const [rating, setRating] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = message.trim();
    if (trimmed.length < 5) {
      setErrorMsg('Tuliskan minimal 5 karakter supaya masukan Anda jelas.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          rating,
          message: trimmed,
          pagePath:
            typeof window !== 'undefined' ? window.location.pathname : '/',
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengirim masukan.');
      }

      setSubmitted(true);
      setMessage('');
      setRating(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat mengirim masukan.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="feedback-modal-title"
      onClick={onClose}
    >
      <div
        className="paper paper-ink w-full max-w-md space-y-4 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-foreground/30 bg-accent/25 text-accent-strong">
              <MessageSquarePlus className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="feedback-modal-title"
                className="text-base font-extrabold text-foreground"
              >
                Beri Masukan / Lapor Bug
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Kritik &amp; saran Anda membantu SpeakPrep AI terus membaik
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal masukan"
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {submitted ? (
          <div className="space-y-4 py-2 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-accent-strong/50 bg-accent/25 text-accent-strong">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-extrabold text-foreground">
                Terima Kasih atas Masukannya!
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Pesan Anda sudah tersimpan ke kotak masuk pengembang dan akan ditinjau untuk pembaruan berikutnya.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setErrorMsg(null);
                }}
                className="rounded-xl border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted"
              >
                Kirim Masukan Lain
              </button>
              <button
                type="button"
                onClick={onClose}
                className="stamp-btn rounded-xl px-4 py-2 text-xs"
              >
                Selesai
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-foreground">
                Kategori
              </span>
              <div className="grid grid-cols-2 gap-2">
                {CATEGORY_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = category === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setCategory(opt.value)}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        active
                          ? 'border-accent-strong bg-accent/25 text-foreground'
                          : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-foreground">
                Pengalaman Anda (opsional)
              </span>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => {
                  const filled = rating !== null && star <= rating;
                  return (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(rating === star ? null : star)}
                      aria-label={`Beri rating ${star} bintang`}
                      className={`rounded-lg border p-1.5 transition ${
                        filled
                          ? 'border-streak/60 bg-streak/15 text-streak'
                          : 'border-border bg-background text-muted-foreground hover:bg-muted'
                      }`}
                    >
                      <Star
                        className={`h-4 w-4 ${filled ? 'fill-current' : ''}`}
                      />
                    </button>
                  );
                })}
                {rating !== null && (
                  <span className="ml-1 text-[11px] font-bold text-muted-foreground">
                    {rating}/5
                  </span>
                )}
              </div>
            </div>

            <label className="block space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground">
                  Pesan / Detail Masalah
                </span>
                <span className="text-[10px] text-muted-foreground tabular-nums">
                  {message.length}/2000
                </span>
              </div>
              <textarea
                required
                minLength={5}
                maxLength={2000}
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Contoh: Saat menekan tombol TTS di HP Safari suara tidak keluar, atau tambahkan topik Speaking baru tentang..."
                className="w-full resize-none rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground focus:border-ring focus:outline-none"
              />
            </label>

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
                <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="stamp-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                {submitting ? 'Mengirim...' : 'Kirim Masukan'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
