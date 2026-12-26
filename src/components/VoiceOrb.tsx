'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { Loader2, Mic, Volume2 } from 'lucide-react';

export type OrbState = 'idle' | 'speaking' | 'recording' | 'analyzing';

interface VoiceOrbProps {
  state: OrbState;
  micLevel?: number; // 0..1 normalized real-time mic input
  eqBars?: number[]; // 0..1 array of frequency/level bars
}

export function VoiceOrb({ state, micLevel, eqBars }: VoiceOrbProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const coreRef = useRef<HTMLDivElement>(null);
  const ring1Ref = useRef<HTMLDivElement>(null);
  const ring2Ref = useRef<HTMLDivElement>(null);
  const hasMicLevel = micLevel !== undefined;

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.killTweensOf([coreRef.current, ring1Ref.current, ring2Ref.current]);

      if (state === 'idle') {
        gsap.to(coreRef.current, {
          scale: 1,
          duration: 0.5,
          ease: 'power2.out',
        });
        gsap.to([ring1Ref.current, ring2Ref.current], {
          scale: 1,
          opacity: 0.25,
          duration: 0.5,
        });
      } else if (state === 'speaking') {
        gsap.to(coreRef.current, {
          scale: 1.08,
          duration: 0.45,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
        gsap.to(ring1Ref.current, {
          scale: 1.35,
          opacity: 0.5,
          duration: 0.9,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
      } else if (state === 'recording') {
        if (!hasMicLevel) {
          gsap.to(coreRef.current, {
            scale: 1.12,
            duration: 0.35,
            repeat: -1,
            yoyo: true,
            ease: 'power1.inOut',
          });
        }
        gsap.fromTo(
          ring1Ref.current,
          { scale: 1, opacity: 0.7 },
          {
            scale: 1.65,
            opacity: 0,
            duration: 1.2,
            repeat: -1,
            ease: 'power2.out',
          }
        );
        gsap.fromTo(
          ring2Ref.current,
          { scale: 1, opacity: 0.5 },
          {
            scale: 1.95,
            opacity: 0,
            duration: 1.2,
            delay: 0.4,
            repeat: -1,
            ease: 'power2.out',
          }
        );
      } else if (state === 'analyzing') {
        gsap.to(coreRef.current, {
          scale: 0.96,
          duration: 0.6,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
        gsap.to(ring1Ref.current, {
          rotation: 360,
          scale: 1.25,
          opacity: 0.45,
          duration: 2.2,
          repeat: -1,
          ease: 'linear',
        });
      }
    }, containerRef);

    return () => ctx.revert();
  }, [state, hasMicLevel]);

  // Smooth real-time core scale modulation from AnalyserNode micLevel
  useEffect(() => {
    if (state !== 'recording' || micLevel === undefined || !coreRef.current) return;
    const targetScale = 1 + Math.min(1, Math.max(0, micLevel)) * 0.24;
    gsap.to(coreRef.current, {
      scale: targetScale,
      duration: 0.08,
      ease: 'power1.out',
      overwrite: 'auto',
    });
  }, [state, micLevel]);

  const colorClasses =
    state === 'recording'
      ? 'from-rose-500 to-amber-500 shadow-[0_0_40px_rgba(244,63,94,0.45)]'
      : state === 'speaking'
        ? 'from-sky-400 to-emerald-400 shadow-[0_0_40px_rgba(56,189,248,0.4)]'
        : state === 'analyzing'
          ? 'from-violet-500 to-emerald-400 shadow-[0_0_40px_rgba(139,92,246,0.4)]'
          : 'from-emerald-500 to-teal-600 shadow-[0_0_24px_rgba(16,185,129,0.25)]';

  const ringBorder =
    state === 'recording'
      ? 'border-rose-400/50'
      : state === 'speaking'
        ? 'border-sky-400/50'
        : 'border-emerald-400/40';

  const bars = eqBars && eqBars.length > 0 ? eqBars : Array.from({ length: 12 }, () => 0.15);

  return (
    <div className="flex flex-col items-center gap-2 select-none">
      <div
        ref={containerRef}
        className="relative flex h-44 w-44 items-center justify-center"
      >
        <div
          ref={ring2Ref}
          className={`absolute h-28 w-28 rounded-full border-2 ${ringBorder} opacity-20`}
        />
        <div
          ref={ring1Ref}
          className={`absolute h-28 w-28 rounded-full border-2 ${ringBorder} opacity-30`}
        />
        <div
          ref={coreRef}
          className={`relative z-10 flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br ${colorClasses} text-zinc-950`}
        >
          {state === 'analyzing' ? (
            <Loader2 className="h-9 w-9 animate-spin text-white" />
          ) : state === 'speaking' ? (
            <Volume2 className="h-9 w-9 text-zinc-950" />
          ) : (
            <Mic className="h-9 w-9 text-zinc-950" />
          )}
        </div>
      </div>

      {/* Live 12-Bar Audio Equalizer when recording */}
      {state === 'recording' && (
        <div className="flex flex-col items-center gap-1.5">
          <div className="flex h-8 items-end gap-1" aria-hidden="true">
            {bars.map((val, idx) => {
              const heightPx = Math.max(4, Math.round(val * 30));
              const barColor =
                val > 0.65
                  ? 'bg-emerald-400'
                  : val > 0.3
                    ? 'bg-amber-400'
                    : 'bg-rose-400/80';
              return (
                <span
                  key={idx}
                  className={`w-1.5 rounded-full transition-[height] duration-75 ${barColor}`}
                  style={{ height: `${heightPx}px` }}
                />
              );
            })}
          </div>
          <span className="text-[11px] font-medium text-zinc-400">
            {(micLevel ?? 0) > 0.04 ? 'Suara mic terdeteksi' : 'Mic aktif — mulai berbicara'}
          </span>
        </div>
      )}
    </div>
  );
}
