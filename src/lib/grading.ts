import type { CambridgeQuestion } from '@/data/ieltsContentTypes';

export function normalizeAnswer(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi, '')
    .replace(/\s+/g, ' ');
}

function getLetterForMatchingHeading(q: CambridgeQuestion, raw: string): string {
  const trimmed = raw.trim();
  if (/^[A-Z]$/i.test(trimmed)) return trimmed.toUpperCase();
  if (q.matchingOptions) {
    const idx = q.matchingOptions.findIndex(
      (opt) => normalizeAnswer(opt) === normalizeAnswer(trimmed)
    );
    if (idx >= 0) return String.fromCharCode(65 + idx);
  }
  return trimmed.toUpperCase();
}

export function gradeQuestion(
  q: CambridgeQuestion,
  userAnswer: string | string[] | undefined
): { correct: boolean; correctAnswerDisplay: string } {
  if (q.type === 'multiple-choice-multiple') {
    const expectedArr = Array.isArray(q.answer) ? q.answer : [String(q.answer)];
    const expectedSet = new Set(expectedArr.map((x) => x.trim().toUpperCase()));
    const userArr = Array.isArray(userAnswer)
      ? userAnswer
      : userAnswer
        ? [userAnswer]
        : [];
    const userSet = new Set(userArr.map((x) => x.trim().toUpperCase()).filter(Boolean));
    const correct =
      userSet.size === expectedSet.size &&
      [...expectedSet].every((ans) => userSet.has(ans));
    return {
      correct,
      correctAnswerDisplay: [...expectedSet].join(', '),
    };
  }

  const rawUser = Array.isArray(userAnswer) ? (userAnswer[0] ?? '') : (userAnswer ?? '');
  const expectedPrimary = Array.isArray(q.answer) ? q.answer.join(', ') : String(q.answer);

  if (
    q.type === 'true-false-not-given' ||
    q.type === 'yes-no-not-given' ||
    q.type === 'multiple-choice-single' ||
    q.type === 'matching-information'
  ) {
    const normalizedUser = normalizeAnswer(rawUser);
    const valid = [expectedPrimary, ...(q.acceptedAnswers ?? [])].map(normalizeAnswer);
    return {
      correct: Boolean(normalizedUser) && valid.includes(normalizedUser),
      correctAnswerDisplay: expectedPrimary,
    };
  }

  if (q.type === 'matching-headings') {
    const userLetter = getLetterForMatchingHeading(q, rawUser);
    const valid = [expectedPrimary, ...(q.acceptedAnswers ?? [])].map((x) =>
      getLetterForMatchingHeading(q, x)
    );
    const idx = expectedPrimary.trim().toUpperCase().charCodeAt(0) - 65;
    const optionText =
      q.matchingOptions && idx >= 0 && q.matchingOptions[idx]
        ? `${expectedPrimary.toUpperCase()} — ${q.matchingOptions[idx]}`
        : expectedPrimary.toUpperCase();

    return {
      correct: Boolean(userLetter) && valid.includes(userLetter),
      correctAnswerDisplay: optionText,
    };
  }

  // Text completion / short-answer / form / note / table completion
  const normalizedUser = normalizeAnswer(rawUser);
  const candidates = [expectedPrimary, ...(q.acceptedAnswers ?? [])].map(normalizeAnswer);
  return {
    correct: Boolean(normalizedUser) && candidates.includes(normalizedUser),
    correctAnswerDisplay: expectedPrimary,
  };
}

export function accuracyToBand(correct: number, total: number): number {
  if (total <= 0) return 4.0;
  const ratio = correct / total;
  if (ratio >= 0.95) return 9.0;
  if (ratio >= 0.88) return 8.5;
  if (ratio >= 0.80) return 8.0;
  if (ratio >= 0.72) return 7.5;
  if (ratio >= 0.64) return 7.0;
  if (ratio >= 0.55) return 6.5;
  if (ratio >= 0.45) return 6.0;
  if (ratio >= 0.35) return 5.5;
  if (ratio >= 0.25) return 5.0;
  if (ratio >= 0.15) return 4.5;
  return 4.0;
}

export function placementScoreToBand(score: number, total: number): number {
  if (total <= 0) return 5.0;
  const ratio = score / total;
  if (ratio >= 0.95) return 8.0;
  if (ratio >= 0.85) return 7.5;
  if (ratio >= 0.70) return 7.0;
  if (ratio >= 0.58) return 6.5;
  if (ratio >= 0.45) return 6.0;
  if (ratio >= 0.30) return 5.5;
  if (ratio >= 0.15) return 5.0;
  return 4.5;
}
