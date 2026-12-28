'use client';

import { useState, useSyncExternalStore } from 'react';
import { KeyRound } from 'lucide-react';
import { ApiKeyModal } from '@/components/ApiKeyModal';
import {
  BYOK_CHANGED_EVENT,
  CLOUD_SYNCED_EVENT,
  getSavedApiKey,
} from '@/lib/storage';

interface ByokRequiredBannerProps {
  featureLabel: string;
  className?: string;
}

function subscribeByok(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(BYOK_CHANGED_EVENT, callback);
  window.addEventListener(CLOUD_SYNCED_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(BYOK_CHANGED_EVENT, callback);
    window.removeEventListener(CLOUD_SYNCED_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

function getByokSnapshot(): boolean {
  return Boolean(getSavedApiKey());
}

function getByokServerSnapshot(): boolean {
  return true;
}

export function ByokRequiredBanner({
  featureLabel,
  className = '',
}: ByokRequiredBannerProps) {
  const hasByok = useSyncExternalStore(
    subscribeByok,
    getByokSnapshot,
    getByokServerSnapshot
  );
  const [modalOpen, setModalOpen] = useState(false);

  if (hasByok && !modalOpen) {
    return null;
  }

  return (
    <>
      {!hasByok && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-streak/45 bg-streak/10 px-4 py-3.5 text-xs ${className}`}
        >
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-streak/40 bg-streak/15 text-streak">
              <KeyRound className="h-4 w-4" />
            </div>
            <div className="space-y-0.5">
              <p className="font-extrabold text-foreground">
                API Key Gemini (BYOK) Belum Terpasang
              </p>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Pasang Gemini API Key gratis milik Anda (cukup 2 menit di Google AI Studio) agar fitur{' '}
                <strong className="text-foreground">{featureLabel}</strong> dan evaluasi AI dapat berjalan. Kunci disimpan terisolasi hanya di browser Anda.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="stamp-btn inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs"
          >
            <KeyRound className="h-3.5 w-3.5" />
            Pasang API Key Gratis
          </button>
        </div>
      )}

      <ApiKeyModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={() => setModalOpen(false)}
      />
    </>
  );
}
