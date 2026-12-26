'use client';

import { useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { Dices, Sparkles, X } from 'lucide-react';

interface TopicWheelModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTopic: (topic: string) => void;
}

const WHEEL_TOPICS = [
  { label: 'Technology', color: '#00a57a' },
  { label: 'Hometown', color: '#f57c00' },
  { label: 'Environment', color: '#86c318' },
  { label: 'Education', color: '#3d6bff' },
  { label: 'Travel', color: '#0ea5e9' },
  { label: 'Work & Career', color: '#d6249f' },
  { label: 'Health & Habits', color: '#16a34a' },
  { label: 'Culture & Art', color: '#e8590c' },
  { label: 'Food & Lifestyle', color: '#eab308' },
  { label: 'Social Media', color: '#6366f1' },
  { label: 'Urban Life', color: '#14b8a6' },
  { label: 'Future Goals', color: '#ec4899' },
] as const;

const SEGMENT_ANGLE = 360 / WHEEL_TOPICS.length;

export function TopicWheelModal({
  isOpen,
  onClose,
  onSelectTopic,
}: TopicWheelModalProps) {
  const wheelRef = useRef<SVGGElement>(null);
  const currentRotRef = useRef(0);

  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<string | null>(null);

  const segments = useMemo(() => {
    const cx = 160;
    const cy = 160;
    const r = 148;

    return WHEEL_TOPICS.map((topic, idx) => {
      const startDeg = idx * SEGMENT_ANGLE - 90;
      const endDeg = (idx + 1) * SEGMENT_ANGLE - 90;
      const startRad = (startDeg * Math.PI) / 180;
      const endRad = (endDeg * Math.PI) / 180;

      const x1 = cx + r * Math.cos(startRad);
      const y1 = cy + r * Math.sin(startRad);
      const x2 = cx + r * Math.cos(endRad);
      const y2 = cy + r * Math.sin(endRad);

      const path = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`;
      const midDeg = (startDeg + endDeg) / 2;
      const midRad = (midDeg * Math.PI) / 180;
      const textX = cx + r * 0.62 * Math.cos(midRad);
      const textY = cy + r * 0.62 * Math.sin(midRad);

      return {
        ...topic,
        path,
        textX,
        textY,
        midDeg,
      };
    });
  }, []);

  if (!isOpen) return null;

  const handleSpin = () => {
    if (spinning || !wheelRef.current) return;
    setSpinning(true);
    setWinner(null);

    const winIdx = Math.floor(Math.random() * WHEEL_TOPICS.length);
    const pointerOffset = 360 - (winIdx * SEGMENT_ANGLE + SEGMENT_ANGLE / 2);
    const extraSpins = 360 * 5;
    const base = currentRotRef.current - (currentRotRef.current % 360);
    const targetRot = base + extraSpins + pointerOffset;
    currentRotRef.current = targetRot;

    gsap.to(wheelRef.current, {
      rotation: targetRot,
      transformOrigin: '160px 160px',
      duration: 3.4,
      ease: 'power4.out',
      onComplete: () => {
        setSpinning(false);
        setWinner(WHEEL_TOPICS[winIdx].label);
      },
    });
  };

  const handleUseWinner = () => {
    if (!winner) return;
    onSelectTopic(winner);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div className="paper paper-ink w-full max-w-md bg-card p-6 text-foreground">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="sticker">
              <Dices className="h-3.5 w-3.5" />
              Roda Topik
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mb-4 text-xs text-muted-foreground">
          Bingung mau bahas apa? Putar roda untuk menentukan topik acak ala IELTS Quest!
        </p>

        {/* Wheel Container */}
        <div className="relative mx-auto flex w-fit flex-col items-center">
          {/* Top Pointer Triangle */}
          <div className="z-10 -mb-2 h-0 w-0 border-x-[10px] border-t-[16px] border-x-transparent border-t-foreground drop-shadow" />

          <svg viewBox="0 0 320 320" className="h-72 w-72 select-none">
            <g ref={wheelRef}>
              {segments.map((seg) => (
                <g key={seg.label}>
                  <path
                    d={seg.path}
                    fill={seg.color}
                    stroke="#14201c"
                    strokeWidth="2"
                  />
                  <text
                    x={seg.textX}
                    y={seg.textY}
                    fill="#ffffff"
                    fontSize="10"
                    fontWeight="700"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    transform={`rotate(${seg.midDeg}, ${seg.textX}, ${seg.textY})`}
                    style={{ textShadow: '0 1px 2px rgba(0,0,0,0.65)' }}
                  >
                    {seg.label}
                  </text>
                </g>
              ))}
              <circle
                cx="160"
                cy="160"
                r="22"
                fill="#b5f23d"
                stroke="#14201c"
                strokeWidth="3"
              />
            </g>
          </svg>
        </div>

        <div className="mt-5 space-y-3 text-center">
          {winner && (
            <div className="rounded-xl border border-border bg-muted p-3">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Topik Terpilih
              </span>
              <p className="mt-0.5 text-lg font-extrabold text-foreground">{winner}</p>
            </div>
          )}

          <div className="flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleSpin}
              disabled={spinning}
              className="stamp-btn inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs disabled:opacity-60"
            >
              <Dices className="h-4 w-4" />
              {spinning ? 'Memutar...' : winner ? 'Putar Ulang' : 'Putar Roda!'}
            </button>

            {winner && (
              <button
                type="button"
                onClick={handleUseWinner}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-bold text-foreground hover:bg-muted"
              >
                <Sparkles className="h-3.5 w-3.5 text-accent-strong" />
                Pakai Topik Ini
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
