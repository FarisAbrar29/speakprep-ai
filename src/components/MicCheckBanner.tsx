'use client';

import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Mic, ShieldAlert } from 'lucide-react';

type MicStatus = 'checking' | 'granted' | 'prompt' | 'denied' | 'unsupported';

export function MicCheckBanner() {
  const [status, setStatus] = useState<MicStatus>('checking');
  const [testing, setTesting] = useState(false);

  const checkPermission = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setStatus('unsupported');
      return;
    }

    try {
      if (navigator.permissions?.query) {
        const res = await navigator.permissions.query({
          name: 'microphone' as PermissionName,
        });
        setStatus(res.state as MicStatus);
        res.onchange = () => {
          setStatus(res.state as MicStatus);
        };
        return;
      }
    } catch {
      // Safari / browsers without microphone permission query support
    }
    setStatus('prompt');
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      void checkPermission();
    }, 0);
    return () => clearTimeout(id);
  }, [checkPermission]);

  const handleRequestMic = async () => {
    setTesting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setStatus('granted');
    } catch {
      setStatus('denied');
    } finally {
      setTesting(false);
    }
  };

  if (status === 'checking' || status === 'granted') {
    return null;
  }

  if (status === 'unsupported') {
    return (
      <div className="flex items-start gap-2.5 rounded-xl border border-streak/40 bg-streak/10 px-4 py-3 text-xs text-foreground">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-streak" />
        <div>
          <p className="font-bold">Browser tidak mendukung rekaman audio langsung</p>
          <p className="text-[11px] text-muted-foreground">
            Gunakan Chrome, Edge, atau Safari versi terbaru melalui HTTPS atau localhost.
          </p>
        </div>
      </div>
    );
  }

  if (status === 'denied') {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/50 bg-danger/10 px-4 py-3 text-xs">
        <div className="flex items-start gap-2.5 text-danger">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-bold">Izin Mikrofon Diblokir Browser</p>
            <p className="text-[11px]">
              Klik ikon gembok/kamera di sebelah URL bar browser Anda → ubah Microphone ke <strong>Allow</strong>, lalu muat ulang halaman.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleRequestMic()}
          disabled={testing}
          className="rounded-lg border border-danger/50 bg-card px-3 py-1.5 text-[11px] font-bold text-danger hover:bg-muted"
        >
          Coba Lagi
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/60 px-4 py-2.5 text-xs">
      <div className="flex items-center gap-2 text-foreground">
        <Mic className="h-4 w-4 text-accent-strong" />
        <span>
          Izinkan mikrofon lebih awal agar saat mulai menjawab rekaman langsung berjalan mulus.
        </span>
      </div>
      <button
        type="button"
        onClick={() => void handleRequestMic()}
        disabled={testing}
        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-[11px] font-bold text-foreground hover:bg-muted"
      >
        <CheckCircle2 className="h-3.5 w-3.5 text-accent-strong" />
        {testing ? 'Memeriksa...' : 'Tes & Izinkan Mikrofon'}
      </button>
    </div>
  );
}
