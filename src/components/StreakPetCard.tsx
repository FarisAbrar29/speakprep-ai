'use client';

import { useState } from 'react';
import { Flame, Snowflake, Sparkles } from 'lucide-react';
import { MascotAvatar, StreakEffect } from '@/components/MascotAvatar';
import { MascotMood } from '@/types/ielts';

interface StreakPetCardProps {
  streak: number;
  todayCount: number;
  dailyTarget: number;
}

const PET_LINES: Record<'frozen' | 'watching' | 'lit', string[]> = {
  frozen: [
    'Brrr... Tinta jurnalku membeku! Ayo 1 sesi singkat biar esnya mencair.',
    'Belum ada stempel hari ini. Mulai 1 sesi Speaking atau 5 kartu Vocab yuk!',
    'Streak masih 0 hari. Jangan biarkan aku membeku di blok es terus dong!',
  ],
  watching: [
    'Api streak sudah menyala, tapi halaman hari ini belum penuh. Selesaikan targetmu!',
    'Aku jagain apinya dulu ya, tapi kamu wajib setor sesi lagi hari ini.',
    'Lumayan hangat! Tinggal kejar target harian biar apinya berkobar penuh.',
  ],
  lit: [
    'Mantap! Api menyala penuh — target hari ini sudah dicap lunas!',
    'Streak hidup dan berkobar! Kalau konsisten begini, Band target makin dekat.',
    'Gacor! Sini istirahat sebentar atau mampir ke 1v1 AI Talk buat bonus.',
  ],
};

export function StreakPetCard({ streak, todayCount, dailyTarget }: StreakPetCardProps) {
  const [lineIndex, setLineIndex] = useState(0);

  const stateKey: 'frozen' | 'watching' | 'lit' =
    streak === 0 ? 'frozen' : todayCount >= dailyTarget ? 'lit' : 'watching';

  const streakEffect: StreakEffect =
    stateKey === 'frozen' ? 'frozen' : stateKey === 'lit' ? 'lit' : 'warm';

  const mood: MascotMood =
    stateKey === 'frozen' ? 'shocked' : stateKey === 'lit' ? 'happy' : 'sarcastic';

  const badgeText =
    stateKey === 'frozen'
      ? 'Beku — Mulai Hari Ini'
      : stateKey === 'lit'
        ? 'Streak Berkobar!'
        : 'Streak Hidup';

  const badgeClass =
    stateKey === 'frozen'
      ? 'inline-flex items-center gap-1.5 rounded-md border-[1.5px] border-sky-800 bg-sky-200 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-sky-950 shadow-[2px_2px_0_0_var(--ink-shadow)] dark:border-sky-400 dark:bg-sky-900/60 dark:text-sky-100'
      : stateKey === 'watching'
        ? 'inline-flex items-center gap-1.5 rounded-md border-[1.5px] border-amber-800 bg-amber-200 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-950 shadow-[2px_2px_0_0_var(--ink-shadow)] dark:border-amber-400 dark:bg-amber-900/50 dark:text-amber-100'
        : 'sticker';

  const lines = PET_LINES[stateKey];
  const currentLine = lines[lineIndex % lines.length];

  return (
    <div
      className={`paper paper-ink flex flex-col items-center gap-3 p-4 text-center sm:flex-row sm:text-left ${
        stateKey === 'frozen'
          ? 'border-sky-500/50 bg-sky-50/40 dark:bg-sky-950/20'
          : stateKey === 'lit'
            ? 'border-amber-500/50 bg-amber-50/30 dark:bg-amber-950/15'
            : ''
      }`}
    >
      <div className="shrink-0 scale-90">
        <MascotAvatar
          mood={mood}
          orbState="idle"
          streakEffect={streakEffect}
          onPoke={() => setLineIndex((i) => i + 1)}
        />
      </div>
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
          <span className={badgeClass}>
            {stateKey === 'frozen' ? (
              <Snowflake className="h-3 w-3" />
            ) : stateKey === 'lit' ? (
              <>
                <Flame className="h-3 w-3" />
                <Sparkles className="h-3 w-3" />
              </>
            ) : (
              <Flame className="h-3 w-3" />
            )}
            {badgeText}
          </span>
          <span
            className={`text-xs font-bold tabular-nums ${
              stateKey === 'frozen'
                ? 'text-sky-700 dark:text-sky-300'
                : 'text-streak'
            }`}
          >
            {streak} Hari Streak
          </span>
        </div>
        <p className="text-sm font-medium leading-relaxed text-foreground">
          “{currentLine}”
        </p>
        <p className="text-[11px] text-muted-foreground tabular-nums">
          Klik maskot untuk ganti dialog • Hari ini: {todayCount}/{dailyTarget} sesi
        </p>
      </div>
    </div>
  );
}
