'use client';

import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { HeatmapDay } from '@/types/ielts';

interface ContributionHeatmapProps {
  days: HeatmapDay[];
}

const HEAT_VAR: Record<HeatmapDay['level'], string> = {
  0: 'var(--heat-0)',
  1: 'var(--heat-1)',
  2: 'var(--heat-2)',
  3: 'var(--heat-3)',
  4: 'var(--heat-4)',
};

export function ContributionHeatmap({ days }: ContributionHeatmapProps) {
  const gridRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<HeatmapDay | null>(null);

  useEffect(() => {
    if (days.length === 0 || !gridRef.current?.querySelector('.heatmap-cell')) {
      return;
    }
    const ctx = gsap.context(() => {
      gsap.from('.heatmap-cell', {
        scale: 0.4,
        opacity: 0,
        duration: 0.35,
        stagger: {
          amount: 0.5,
          from: 'start',
        },
        ease: 'back.out(1.5)',
      });
    }, gridRef);

    return () => ctx.revert();
  }, [days.length]);

  const weeks: HeatmapDay[][] = [];
  for (let i = 0; i < days.length; i += 7) {
    weeks.push(days.slice(i, i + 7));
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {hovered ? (
            <span className="font-semibold text-foreground tabular-nums">
              {hovered.date}:{' '}
              {hovered.count > 0
                ? `${hovered.count} sesi latihan (Avg Band ${hovered.avgBand?.toFixed(1) ?? '-'})`
                : 'Belum ada latihan'}
            </span>
          ) : (
            'Arahkan kursor ke kotak untuk melihat detail stempel harian'
          )}
        </span>
        <div className="flex items-center gap-1.5">
          <span>Sedikit</span>
          {([0, 1, 2, 3, 4] as const).map((lvl) => (
            <span
              key={lvl}
              className="h-3 w-3 rounded-[3px] border border-border"
              style={{ backgroundColor: HEAT_VAR[lvl] }}
            />
          ))}
          <span>Banyak</span>
        </div>
      </div>

      <div ref={gridRef} className="overflow-x-auto pb-1">
        <div className="inline-flex min-w-max gap-1.5">
          {weeks.map((week, wIdx) => (
            <div key={wIdx} className="flex flex-col gap-1.5">
              {week.map((day) => (
                <button
                  key={day.date}
                  type="button"
                  onMouseEnter={() => setHovered(day)}
                  onFocus={() => setHovered(day)}
                  onMouseLeave={() => setHovered(null)}
                  aria-label={`${day.date}: ${day.count} sesi`}
                  style={{ backgroundColor: HEAT_VAR[day.level] }}
                  className="heatmap-cell h-3.5 w-3.5 rounded-[3px] border border-border/80 transition-transform hover:scale-125 focus:outline-none"
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
