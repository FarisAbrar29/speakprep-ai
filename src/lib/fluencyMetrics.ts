export const FILLER_PATTERNS = [
  'um',
  'uh',
  'uhh',
  'umm',
  'erm',
  'er',
  'like',
  'you know',
  'actually',
  'basically',
  'i mean',
  'sort of',
  'kind of',
] as const;

export interface FluencyMetrics {
  wordCount: number;
  wpm: number;
  paceLabel: 'Terlalu Lambat' | 'Ideal IELTS' | 'Agak Cepat';
  paceTone: 'amber' | 'emerald' | 'sky';
  totalFillers: number;
  fillerBreakdown: { phrase: string; count: number }[];
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const COMBINED_FILLER_REGEX = new RegExp(
  `\\b(${[...FILLER_PATTERNS]
    .sort((a, b) => b.length - a.length)
    .map(escapeRegex)
    .join('|')})\\b`,
  'gi'
);

export function analyzeFluency(transcript: string, durationSeconds: number): FluencyMetrics {
  const words = transcript.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const wpm = durationSeconds > 0 ? Math.round((wordCount / durationSeconds) * 60) : 0;

  let paceLabel: FluencyMetrics['paceLabel'] = 'Ideal IELTS';
  let paceTone: FluencyMetrics['paceTone'] = 'emerald';
  if (wpm < 105) {
    paceLabel = 'Terlalu Lambat';
    paceTone = 'amber';
  } else if (wpm > 165) {
    paceLabel = 'Agak Cepat';
    paceTone = 'sky';
  }

  const counts = new Map<string, number>();
  const matches = transcript.match(COMBINED_FILLER_REGEX) ?? [];
  for (const m of matches) {
    const key = m.toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const fillerBreakdown = Array.from(counts.entries())
    .map(([phrase, count]) => ({ phrase, count }))
    .sort((a, b) => b.count - a.count);

  const totalFillers = fillerBreakdown.reduce((sum, item) => sum + item.count, 0);

  return {
    wordCount,
    wpm,
    paceLabel,
    paceTone,
    totalFillers,
    fillerBreakdown,
  };
}

export function tokenizeTranscriptWithFillers(
  transcript: string
): { text: string; isFiller: boolean }[] {
  if (!transcript) return [];
  const tokens: { text: string; isFiller: boolean }[] = [];
  let lastIndex = 0;

  const regex = new RegExp(COMBINED_FILLER_REGEX.source, 'gi');
  let match: RegExpExecArray | null;
  while ((match = regex.exec(transcript)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({
        text: transcript.slice(lastIndex, match.index),
        isFiller: false,
      });
    }
    tokens.push({
      text: match[0],
      isFiller: true,
    });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < transcript.length) {
    tokens.push({
      text: transcript.slice(lastIndex),
      isFiller: false,
    });
  }

  return tokens;
}
