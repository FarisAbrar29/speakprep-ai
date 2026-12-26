'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  RotateCcw,
  ShieldCheck,
  Stamp,
} from 'lucide-react';

const TURNSTILE_SITE_KEY =
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? '';

export const isTurnstileConfigured = Boolean(TURNSTILE_SITE_KEY);

export interface CaptchaVerificationState {
  humanPassed: boolean;
  turnstileToken: string | null;
}

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      theme?: 'auto' | 'light' | 'dark';
      size?: 'normal' | 'compact' | 'flexible';
      callback?: (token: string) => void;
      'expired-callback'?: () => void;
      'error-callback'?: () => void;
    }
  ) => string;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

interface FieldJournalCaptchaProps {
  onVerifyChange: (state: CaptchaVerificationState) => void;
}

const STAMP_THRESHOLD_RATIO = 0.92;
const KNOB_SIZE_PX = 40;
const TRACK_PADDING_PX = 4;

export function FieldJournalCaptcha({
  onVerifyChange,
}: FieldJournalCaptchaProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const turnstileRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const draggingRef = useRef(false);
  const humanPassedRef = useRef(false);

  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [humanPassed, setHumanPassed] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileError, setTurnstileError] = useState<string | null>(null);
  const [hint, setHint] = useState<string>(
    'Geser stempel sampai ujung kanan untuk membuka jurnal.'
  );

  const notifyParent = useCallback(
    (passed: boolean, token: string | null) => {
      onVerifyChange({ humanPassed: passed, turnstileToken: token });
    },
    [onVerifyChange]
  );

  // Load & mount Cloudflare Turnstile only when site key is configured
  useEffect(() => {
    if (!isTurnstileConfigured) return;

    let cancelled = false;

    const mountWidget = () => {
      if (
        cancelled ||
        !turnstileRef.current ||
        !window.turnstile ||
        widgetIdRef.current
      ) {
        return;
      }

      widgetIdRef.current = window.turnstile.render(turnstileRef.current, {
        sitekey: TURNSTILE_SITE_KEY,
        theme: 'auto',
        size: 'flexible',
        callback: (token: string) => {
          if (cancelled) return;
          setTurnstileToken(token);
          setTurnstileError(null);
          notifyParent(humanPassedRef.current, token);
        },
        'expired-callback': () => {
          if (cancelled) return;
          setTurnstileToken(null);
          setTurnstileError('Verifikasi Turnstile kedaluwarsa. Silakan ulangi.');
          notifyParent(humanPassedRef.current, null);
        },
        'error-callback': () => {
          if (cancelled) return;
          setTurnstileToken(null);
          setTurnstileError(
            'Gagal memuat verifikasi Cloudflare Turnstile. Periksa koneksi Anda.'
          );
          notifyParent(humanPassedRef.current, null);
        },
      });
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[data-cf-turnstile="true"]'
    );

    if (window.turnstile) {
      mountWidget();
    } else if (existingScript) {
      existingScript.addEventListener('load', mountWidget);
    } else {
      const script = document.createElement('script');
      script.src =
        'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      script.dataset.cfTurnstile = 'true';
      script.addEventListener('load', mountWidget);
      script.addEventListener('error', () => {
        if (cancelled) return;
        setTurnstileError(
          'Tidak dapat terhubung ke server Cloudflare Turnstile.'
        );
      });
      document.head.appendChild(script);
    }

    return () => {
      cancelled = true;
      if (existingScript) {
        existingScript.removeEventListener('load', mountWidget);
      }
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [notifyParent]);

  const computeRatioFromClientX = (clientX: number): number => {
    const track = trackRef.current;
    if (!track) return 0;
    const rect = track.getBoundingClientRect();
    const usableWidth = Math.max(
      1,
      rect.width - KNOB_SIZE_PX - TRACK_PADDING_PX * 2
    );
    const offset = clientX - rect.left - TRACK_PADDING_PX - KNOB_SIZE_PX / 2;
    return Math.min(1, Math.max(0, offset / usableWidth));
  };

  const lockAsPassed = () => {
    draggingRef.current = false;
    humanPassedRef.current = true;
    setDragging(false);
    setProgress(1);
    setHumanPassed(true);
    setHint('Stempel jurnal terpasang! Siap melanjutkan.');
    notifyParent(true, turnstileToken);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (humanPassed) return;
    draggingRef.current = true;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    const ratio = computeRatioFromClientX(e.clientX);
    setProgress(ratio);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || humanPassed) return;
    const ratio = computeRatioFromClientX(e.clientX);
    setProgress(ratio);
    if (ratio >= STAMP_THRESHOLD_RATIO) {
      lockAsPassed();
    }
  };

  const handlePointerUp = () => {
    if (!draggingRef.current || humanPassed) return;
    draggingRef.current = false;
    setDragging(false);
    if (progress >= STAMP_THRESHOLD_RATIO) {
      lockAsPassed();
    } else {
      setProgress(0);
      setHint('Belum sampai ujung — geser stempel penuh ke kanan.');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (humanPassed) return;
    if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      lockAsPassed();
    }
  };

  const handleResetSlider = () => {
    humanPassedRef.current = false;
    setProgress(0);
    setHumanPassed(false);
    setHint('Geser stempel sampai ujung kanan untuk membuka jurnal.');
    notifyParent(false, turnstileToken);
  };

  const fullyReady =
    humanPassed && (!isTurnstileConfigured || Boolean(turnstileToken));

  return (
    <div className="space-y-2.5 rounded-2xl border border-foreground/25 bg-muted/45 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div
            className={`flex h-6 w-6 items-center justify-center rounded-lg border ${
              fullyReady
                ? 'border-accent-strong bg-accent text-accent-foreground'
                : 'border-border bg-card text-muted-foreground'
            }`}
          >
            {fullyReady ? (
              <ShieldCheck className="h-3.5 w-3.5" />
            ) : (
              <Stamp className="h-3.5 w-3.5" />
            )}
          </div>
          <span className="text-[11px] font-extrabold tracking-tight text-foreground">
            Verifikasi Penjelajah
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {humanPassed && (
            <button
              type="button"
              onClick={handleResetSlider}
              title="Ulangi stempel"
              className="rounded-md p-1 text-muted-foreground transition hover:bg-card hover:text-foreground"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          )}
          <span
            className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${
              fullyReady
                ? 'border-accent-strong/50 bg-accent/25 text-foreground'
                : 'border-border bg-card text-muted-foreground'
            }`}
          >
            {fullyReady ? 'Terverifikasi ✓' : 'Belum Distempel'}
          </span>
        </div>
      </div>

      {/* Interactive Stamp Slider */}
      <div
        ref={trackRef}
        role="slider"
        tabIndex={humanPassed ? -1 : 0}
        aria-label="Geser stempel jurnal ke kanan untuk verifikasi manusia"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative flex h-12 w-full select-none items-center overflow-hidden rounded-xl border-2 touch-none transition ${
          humanPassed
            ? 'border-accent-strong bg-accent/20 cursor-default'
            : 'border-foreground/30 bg-background cursor-grab active:cursor-grabbing focus:border-accent-strong focus:outline-none'
        }`}
      >
        {/* Filled Stamp Progress */}
        <div
          className={`pointer-events-none absolute inset-y-0 left-0 ${
            humanPassed ? 'bg-accent/35' : 'bg-accent/25'
          } ${dragging ? '' : 'transition-[width] duration-200 ease-out'}`}
          style={{ width: `${Math.max(0, progress) * 100}%` }}
        />

        {/* Center Instruction Text */}
        <span
          className={`pointer-events-none relative z-10 w-full px-12 text-center text-[11px] font-bold transition ${
            humanPassed ? 'text-foreground' : 'text-muted-foreground'
          }`}
        >
          {humanPassed ? (
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-accent-strong" />
              Stempel Jurnal Terpasang!
            </span>
          ) : (
            'Geser stempel ke kanan →'
          )}
        </span>

        {/* Draggable Stamp Knob */}
        <div
          className={`pointer-events-none absolute z-20 flex h-10 w-10 items-center justify-center rounded-lg border border-foreground/75 shadow-[2px_2px_0_0_var(--ink-shadow)] ${
            humanPassed
              ? 'bg-accent text-accent-foreground'
              : 'bg-card text-foreground'
          } ${dragging ? '' : 'transition-[left] duration-200 ease-out'}`}
          style={{
            left: `calc(${TRACK_PADDING_PX}px + ${progress} * (100% - ${KNOB_SIZE_PX + TRACK_PADDING_PX * 2}px))`,
          }}
        >
          {humanPassed ? (
            <Stamp className="h-4 w-4" />
          ) : (
            <ChevronRight className="h-4 w-4" />
          )}
        </div>
      </div>

      <p className="text-[10px] text-muted-foreground">{hint}</p>

      {/* Real Server-side Anti-Bot Layer (Cloudflare Turnstile) */}
      {isTurnstileConfigured ? (
        <div className="space-y-1.5 pt-1">
          <div ref={turnstileRef} className="min-h-[65px] w-full" />
          {turnstileError && (
            <p className="text-[10px] font-semibold text-danger">
              {turnstileError}
            </p>
          )}
        </div>
      ) : (
        <p className="text-[10px] text-muted-foreground/80">
          Proteksi anti-bot server (Cloudflare Turnstile) otomatis aktif setelah{' '}
          <code>NEXT_PUBLIC_TURNSTILE_SITE_KEY</code> diisi saat rilis publik.
        </p>
      )}
    </div>
  );
}
