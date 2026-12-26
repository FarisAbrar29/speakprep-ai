import { VocabCard } from '@/types/ielts';

export type SrsRating = 'again' | 'hard' | 'good' | 'easy';

const DAY_MS = 24 * 60 * 60 * 1000;
const TEN_MIN_MS = 10 * 60 * 1000;

export function reviewCardSrs(
  card: VocabCard,
  rating: SrsRating,
  now = new Date()
): VocabCard {
  const prevInterval = card.srsIntervalDays ?? 0;
  const prevEase = card.srsEaseFactor ?? 2.5;
  const prevReps = card.srsRepetitions ?? 0;

  let nextIntervalDays = 1;
  let nextEase = prevEase;
  let nextReps = prevReps;
  let nextReviewMs = now.getTime();

  if (rating === 'again') {
    nextReps = 0;
    nextIntervalDays = 0;
    nextEase = Math.max(1.3, prevEase - 0.2);
    nextReviewMs = now.getTime() + TEN_MIN_MS;
  } else if (rating === 'hard') {
    nextReps = prevReps + 1;
    nextIntervalDays = Math.max(1, Math.round((prevInterval || 1) * 1.2));
    nextEase = Math.max(1.3, prevEase - 0.15);
    nextReviewMs = now.getTime() + nextIntervalDays * DAY_MS;
  } else if (rating === 'good') {
    nextReps = prevReps + 1;
    if (nextReps === 1) nextIntervalDays = 1;
    else if (nextReps === 2) nextIntervalDays = 3;
    else if (nextReps === 3) nextIntervalDays = 7;
    else nextIntervalDays = Math.max(1, Math.round(prevInterval * prevEase));
    nextReviewMs = now.getTime() + nextIntervalDays * DAY_MS;
  } else {
    // easy
    nextReps = prevReps + 1;
    if (nextReps === 1) nextIntervalDays = 4;
    else nextIntervalDays = Math.max(4, Math.round(prevInterval * prevEase * 1.3));
    nextEase = Math.min(3.0, prevEase + 0.15);
    nextReviewMs = now.getTime() + nextIntervalDays * DAY_MS;
  }

  return {
    ...card,
    srsIntervalDays: nextIntervalDays,
    srsEaseFactor: Math.round(nextEase * 100) / 100,
    srsRepetitions: nextReps,
    srsLastReviewedAt: now.toISOString(),
    srsNextReviewAt: new Date(nextReviewMs).toISOString(),
    mastered: nextReps >= 3 && nextIntervalDays >= 7,
  };
}

export function isCardDue(card: VocabCard, nowMs = Date.now()): boolean {
  if (!card.srsNextReviewAt) {
    return !card.mastered;
  }
  const dueMs = Date.parse(card.srsNextReviewAt);
  if (Number.isNaN(dueMs)) return !card.mastered;
  return dueMs <= nowMs;
}

export function previewSrsLabel(card: VocabCard, rating: SrsRating): string {
  const simulated = reviewCardSrs(card, rating, new Date(0));
  const days = simulated.srsIntervalDays ?? 0;
  if (days === 0) return '10 mnt';
  if (days === 1) return '1 hari';
  return `${days} hari`;
}

export function formatDueStatus(card: VocabCard, nowMs = Date.now()): string {
  if (!card.srsNextReviewAt) {
    return card.mastered ? 'Hafal' : 'Siap Review';
  }
  const dueMs = Date.parse(card.srsNextReviewAt);
  if (Number.isNaN(dueMs) || dueMs <= nowMs) {
    return 'Jatuh tempo';
  }
  const diffDays = Math.ceil((dueMs - nowMs) / DAY_MS);
  if (diffDays <= 1) return 'Besok';
  return `Dalam ${diffDays} hari`;
}
