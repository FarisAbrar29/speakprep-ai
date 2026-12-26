'use client';

import { useMemo, useState } from 'react';
import { TrendingUp } from 'lucide-react';

export interface BandTrendPoint {
  id: string;
  dateKey: string;
  createdAt: string;
  skill: 'speaking' | 'writing' | 'reading' | 'listening';
  band: number;
  label: string;
}

interface BandTrendChartProps {
  points: BandTrendPoint[];
  targetBand: number;
}

const SKILL_META: Record<
  BandTrendPoint['skill'],
  { label: string; colorVar: string }
> = {
  speaking: { label: 'Speaking', colorVar: 'var(--skill-speaking)' },
  writing: { label: 'Writing', colorVar: 'var(--skill-writing)' },
  reading: { label: 'Reading', colorVar: 'var(--skill-reading)' },
  listening: { label: 'Listening', colorVar: 'var(--skill-listening)' },
};

const CHART_WIDTH = 620;
const CHART_HEIGHT = 210;
const CHART_PAD_L = 34;
const CHART_PAD_R = 16;
const CHART_PAD_T = 18;
const CHART_PAD_B = 26;
const CHART_PLOT_W = CHART_WIDTH - CHART_PAD_L - CHART_PAD_R;
const CHART_PLOT_H = CHART_HEIGHT - CHART_PAD_T - CHART_PAD_B;
const CHART_MIN_BAND = 4.0;
const CHART_MAX_BAND = 9.0;

function yForBand(band: number): number {
  const clamped = Math.max(CHART_MIN_BAND, Math.min(CHART_MAX_BAND, band));
  const ratio = (clamped - CHART_MIN_BAND) / (CHART_MAX_BAND - CHART_MIN_BAND);
  return CHART_PAD_T + CHART_PLOT_H * (1 - ratio);
}

function xForIndex(idx: number, len: number): number {
  if (len <= 1) return CHART_PAD_L + CHART_PLOT_W / 2;
  return CHART_PAD_L + (idx / (len - 1)) * CHART_PLOT_W;
}

export function BandTrendChart({ points, targetBand }: BandTrendChartProps) {
  const [filter, setFilter] = useState<'all' | BandTrendPoint['skill']>('all');
  const [activeId, setActiveId] = useState<string | null>(null);

  const visiblePoints = useMemo(() => {
    const filtered =
      filter === 'all' ? points : points.filter((p) => p.skill === filter);
    return [...filtered]
      .sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      )
      .slice(-20);
  }, [points, filter]);

  const width = CHART_WIDTH;
  const height = CHART_HEIGHT;
  const padL = CHART_PAD_L;
  const padR = CHART_PAD_R;

  const polylinePoints = useMemo(() => {
    if (visiblePoints.length < 2) return '';
    return visiblePoints
      .map(
        (p, i) =>
          `${xForIndex(i, visiblePoints.length).toFixed(1)},${yForBand(p.band).toFixed(1)}`
      )
      .join(' ');
  }, [visiblePoints]);

  const activePoint =
    visiblePoints.find((p) => p.id === activeId) ??
    visiblePoints[visiblePoints.length - 1] ??
    null;

  const targetY = yForBand(targetBand);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-accent-strong" />
          <div>
            <h2 className="text-base font-bold text-foreground">
              Grafik Tren Band Score
            </h2>
            <p className="text-xs text-muted-foreground">
              Perkembangan skor sesi vs Target Band {targetBand.toFixed(1)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['all', 'speaking', 'writing', 'reading', 'listening'] as const).map(
            (key) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setFilter(key);
                  setActiveId(null);
                }}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                  filter === key
                    ? 'border-foreground bg-accent text-accent-foreground'
                    : 'border-border bg-background text-muted-foreground hover:text-foreground'
                }`}
              >
                {key === 'all' ? 'Semua' : SKILL_META[key].label}
              </button>
            )
          )}
        </div>
      </div>

      {visiblePoints.length < 2 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/40 p-8 text-center">
          <p className="text-xs text-muted-foreground">
            Butuh minimal 2 sesi {filter === 'all' ? '' : SKILL_META[filter].label}{' '}
            untuk menggambar grafik tren Band Score Anda.
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="h-52 w-full min-w-[440px]"
              role="img"
              aria-label="Grafik Tren Band Score IELTS"
            >
              {/* Horizontal Band Gridlines */}
              {[4, 5, 6, 7, 8, 9].map((b) => {
                const y = yForBand(b);
                return (
                  <g key={b}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={width - padR}
                      y2={y}
                      stroke="var(--border)"
                      strokeWidth="1"
                    />
                    <text
                      x={padL - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      fontSize="10"
                      fill="var(--muted-foreground)"
                    >
                      {b.toFixed(1)}
                    </text>
                  </g>
                );
              })}

              {/* Target Band Reference Line */}
              <line
                x1={padL}
                y1={targetY}
                x2={width - padR}
                y2={targetY}
                stroke="var(--accent-strong)"
                strokeWidth="1.5"
                strokeDasharray="5 4"
              />
              <text
                x={width - padR}
                y={Math.max(12, targetY - 5)}
                textAnchor="end"
                fontSize="10"
                fontWeight="700"
                fill="var(--accent-strong)"
              >
                Target {targetBand.toFixed(1)}
              </text>

              {/* Trend Line */}
              <polyline
                fill="none"
                stroke="var(--foreground)"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={polylinePoints}
              />

              {/* Data Points */}
              {visiblePoints.map((p, idx) => {
                const cx = xForIndex(idx, visiblePoints.length);
                const cy = yForBand(p.band);
                const isSelected = activePoint?.id === p.id;
                const dotColor = SKILL_META[p.skill].colorVar;
                return (
                  <g
                    key={p.id}
                    className="cursor-pointer"
                    onMouseEnter={() => setActiveId(p.id)}
                    onClick={() => setActiveId(p.id)}
                  >
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isSelected ? 7 : 5}
                      fill={dotColor}
                      stroke="var(--card)"
                      strokeWidth="2"
                    />
                    {(idx === 0 ||
                      idx === visiblePoints.length - 1 ||
                      isSelected) && (
                      <text
                        x={cx}
                        y={height - 6}
                        textAnchor="middle"
                        fontSize="9.5"
                        fill="var(--muted-foreground)"
                      >
                        {p.dateKey.slice(5)}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {activePoint && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/50 px-3.5 py-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: SKILL_META[activePoint.skill].colorVar }}
                />
                <span className="font-bold text-foreground">
                  {SKILL_META[activePoint.skill].label}
                </span>
                <span className="truncate text-muted-foreground">
                  {activePoint.label}
                </span>
              </div>
              <div className="flex items-center gap-2 tabular-nums">
                <span className="text-muted-foreground">{activePoint.dateKey}</span>
                <span className="rounded bg-accent px-2 py-0.5 font-extrabold text-accent-foreground">
                  Band {activePoint.band.toFixed(1)}
                </span>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
