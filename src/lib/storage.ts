import {
  BackupPayload,
  HeatmapDay,
  ListeningSession,
  MockExamRecord,
  PlacementResult,
  ReadingSession,
  SpeakingSession,
  StudyGoal,
  VocabCard,
  WritingSession,
} from '@/types/ielts';
import { reviewCardSrs, SrsRating } from '@/lib/srs';

const SESSIONS_KEY = 'ielts_speaking_sessions_v1';
const WRITING_SESSIONS_KEY = 'ielts_writing_sessions_v1';
const READING_SESSIONS_KEY = 'ielts_reading_sessions_v1';
const LISTENING_SESSIONS_KEY = 'ielts_listening_sessions_v1';
const MOCK_EXAMS_KEY = 'ielts_mock_exams_v1';
const VOCAB_DECK_KEY = 'ielts_vocab_deck_v1';
const STUDY_GOAL_KEY = 'ielts_study_goal_v1';
const PLACEMENT_RESULT_KEY = 'ielts_placement_result_v1';
const ONBOARDING_DONE_KEY = 'ielts_onboarding_done_v1';
const LEGACY_API_KEY_STORAGE = 'ielts_byok_gemini_key_v1';
const ACTIVE_API_KEY_OWNER_STORAGE = 'ielts_byok_active_owner_v1';
let activeApiKeyUserId: string | null | undefined = undefined;

function resolveActiveApiKeyOwner(): string | null {
  if (typeof window === 'undefined') return null;
  if (activeApiKeyUserId === undefined) {
    activeApiKeyUserId =
      localStorage.getItem(ACTIVE_API_KEY_OWNER_STORAGE) || null;
  }
  return activeApiKeyUserId;
}

function getApiKeyStorageKey(userId: string | null): string {
  return userId
    ? `${LEGACY_API_KEY_STORAGE}_${userId}`
    : `${LEGACY_API_KEY_STORAGE}_guest`;
}

export const STORAGE_MUTATION_EVENT = 'speakprep:storage-mutation';
export const CLOUD_SYNCED_EVENT = 'speakprep:cloud-synced';
export const BYOK_CHANGED_EVENT = 'speakprep:byok-changed';

export type PracticeSkill = 'speaking' | 'writing' | 'reading' | 'listening';

export type StorageMutationDetail =
  | {
      type: 'upsert_session';
      skill: PracticeSkill;
      session: SpeakingSession | WritingSession | ReadingSession | ListeningSession;
    }
  | {
      type: 'delete_session';
      skill: PracticeSkill;
      id: string;
    }
  | {
      type: 'upsert_vocab';
      card: VocabCard;
    }
  | {
      type: 'delete_vocab';
      id: string;
    }
  | {
      type: 'upsert_profile';
    }
  | {
      type: 'full_push';
      replaceAll?: boolean;
    };

let suppressMutationEvents = false;

function emitStorageMutation(detail: StorageMutationDetail): void {
  if (suppressMutationEvents || typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<StorageMutationDetail>(STORAGE_MUTATION_EVENT, { detail }));
}

export function emitCloudSynced(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(CLOUD_SYNCED_EVENT));
}

export interface TrackableSession {
  createdAt: string;
  dateKey?: string;
  evaluation: { overallBand: number };
}

export function getLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function setActiveApiKeyOwner(userId: string | null): void {
  if (typeof window === 'undefined') return;
  activeApiKeyUserId = userId;
  if (userId) {
    localStorage.setItem(ACTIVE_API_KEY_OWNER_STORAGE, userId);
    const scopedKey = getApiKeyStorageKey(userId);
    const existingScoped = localStorage.getItem(scopedKey);
    const legacyKey = localStorage.getItem(LEGACY_API_KEY_STORAGE);
    if (!existingScoped && legacyKey) {
      localStorage.setItem(scopedKey, legacyKey);
      localStorage.removeItem(LEGACY_API_KEY_STORAGE);
    }
  } else {
    localStorage.removeItem(ACTIVE_API_KEY_OWNER_STORAGE);
  }
  window.dispatchEvent(new Event(BYOK_CHANGED_EVENT));
  emitCloudSynced();
}

export function getSavedApiKey(): string {
  if (typeof window === 'undefined') return '';
  const owner = resolveActiveApiKeyOwner();
  const scoped = localStorage.getItem(getApiKeyStorageKey(owner));
  if (scoped) return scoped;
  if (!owner) {
    return localStorage.getItem(LEGACY_API_KEY_STORAGE) ?? '';
  }
  return '';
}

export function saveApiKey(key: string): void {
  if (typeof window === 'undefined') return;
  const owner = resolveActiveApiKeyOwner();
  const storageKey = getApiKeyStorageKey(owner);
  const trimmed = key.trim();
  if (!trimmed) {
    localStorage.removeItem(storageKey);
  } else {
    localStorage.setItem(storageKey, trimmed);
  }
  if (owner) {
    localStorage.removeItem(LEGACY_API_KEY_STORAGE);
  }
  window.dispatchEvent(new Event(BYOK_CHANGED_EVENT));
}

function readSortedSessions<T extends { createdAt: string }>(key: string): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as T[];
    return Array.isArray(parsed)
      ? parsed.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )
      : [];
  } catch {
    return [];
  }
}

export function getSessions(): SpeakingSession[] {
  return readSortedSessions<SpeakingSession>(SESSIONS_KEY);
}

export function getSessionById(id: string): SpeakingSession | null {
  return getSessions().find((s) => s.id === id) ?? null;
}

export function saveSession(session: SpeakingSession): void {
  if (typeof window === 'undefined') return;
  const existing = getSessions().filter((s) => s.id !== session.id);
  localStorage.setItem(SESSIONS_KEY, JSON.stringify([session, ...existing]));
  emitStorageMutation({ type: 'upsert_session', skill: 'speaking', session });
}

export function deleteSession(id: string): void {
  if (typeof window === 'undefined') return;
  const filtered = getSessions().filter((s) => s.id !== id);
  localStorage.setItem(SESSIONS_KEY, JSON.stringify(filtered));
  emitStorageMutation({ type: 'delete_session', skill: 'speaking', id });
}

export function getWritingSessions(): WritingSession[] {
  return readSortedSessions<WritingSession>(WRITING_SESSIONS_KEY);
}

export function getWritingSessionById(id: string): WritingSession | null {
  return getWritingSessions().find((s) => s.id === id) ?? null;
}

export function saveWritingSession(session: WritingSession): void {
  if (typeof window === 'undefined') return;
  const existing = getWritingSessions().filter((s) => s.id !== session.id);
  localStorage.setItem(WRITING_SESSIONS_KEY, JSON.stringify([session, ...existing]));
  emitStorageMutation({ type: 'upsert_session', skill: 'writing', session });
}

export function deleteWritingSession(id: string): void {
  if (typeof window === 'undefined') return;
  const filtered = getWritingSessions().filter((s) => s.id !== id);
  localStorage.setItem(WRITING_SESSIONS_KEY, JSON.stringify(filtered));
  emitStorageMutation({ type: 'delete_session', skill: 'writing', id });
}

export function getReadingSessions(): ReadingSession[] {
  return readSortedSessions<ReadingSession>(READING_SESSIONS_KEY);
}

export function saveReadingSession(session: ReadingSession): void {
  if (typeof window === 'undefined') return;
  const existing = getReadingSessions().filter((s) => s.id !== session.id);
  localStorage.setItem(READING_SESSIONS_KEY, JSON.stringify([session, ...existing]));
  emitStorageMutation({ type: 'upsert_session', skill: 'reading', session });
}

export function deleteReadingSession(id: string): void {
  if (typeof window === 'undefined') return;
  const filtered = getReadingSessions().filter((s) => s.id !== id);
  localStorage.setItem(READING_SESSIONS_KEY, JSON.stringify(filtered));
  emitStorageMutation({ type: 'delete_session', skill: 'reading', id });
}

export function getListeningSessions(): ListeningSession[] {
  return readSortedSessions<ListeningSession>(LISTENING_SESSIONS_KEY);
}

export function saveListeningSession(session: ListeningSession): void {
  if (typeof window === 'undefined') return;
  const existing = getListeningSessions().filter((s) => s.id !== session.id);
  localStorage.setItem(LISTENING_SESSIONS_KEY, JSON.stringify([session, ...existing]));
  emitStorageMutation({ type: 'upsert_session', skill: 'listening', session });
}

export function deleteListeningSession(id: string): void {
  if (typeof window === 'undefined') return;
  const filtered = getListeningSessions().filter((s) => s.id !== id);
  localStorage.setItem(LISTENING_SESSIONS_KEY, JSON.stringify(filtered));
  emitStorageMutation({ type: 'delete_session', skill: 'listening', id });
}

export function getVocabCards(): VocabCard[] {
  return readSortedSessions<VocabCard>(VOCAB_DECK_KEY);
}

export function saveVocabCard(
  card: Omit<VocabCard, 'id' | 'createdAt' | 'mastered'>
): VocabCard {
  const existing = getVocabCards();
  const normalizedTerm = card.term.trim().toLowerCase();
  const duplicate = existing.find(
    (c) => c.kind === card.kind && c.term.trim().toLowerCase() === normalizedTerm
  );
  if (duplicate) return duplicate;

  const created: VocabCard = {
    ...card,
    term: card.term.trim(),
    id: crypto.randomUUID(),
    mastered: false,
    createdAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    localStorage.setItem(VOCAB_DECK_KEY, JSON.stringify([created, ...existing]));
    emitStorageMutation({ type: 'upsert_vocab', card: created });
  }
  return created;
}

export function toggleVocabMastered(id: string): void {
  if (typeof window === 'undefined') return;
  let updatedCard: VocabCard | null = null;
  const updated = getVocabCards().map((c) => {
    if (c.id === id) {
      updatedCard = { ...c, mastered: !c.mastered };
      return updatedCard;
    }
    return c;
  });
  localStorage.setItem(VOCAB_DECK_KEY, JSON.stringify(updated));
  if (updatedCard) {
    emitStorageMutation({ type: 'upsert_vocab', card: updatedCard });
  }
}

export function rateVocabCardSrs(id: string, rating: SrsRating): VocabCard | null {
  if (typeof window === 'undefined') return null;
  let updatedCard: VocabCard | null = null;
  const now = new Date();
  const updated = getVocabCards().map((c) => {
    if (c.id === id) {
      updatedCard = reviewCardSrs(c, rating, now);
      return updatedCard;
    }
    return c;
  });
  localStorage.setItem(VOCAB_DECK_KEY, JSON.stringify(updated));
  if (updatedCard) {
    emitStorageMutation({ type: 'upsert_vocab', card: updatedCard });
  }
  return updatedCard;
}

export function getMockExams(): MockExamRecord[] {
  return readSortedSessions<MockExamRecord>(MOCK_EXAMS_KEY);
}

export function saveMockExam(record: MockExamRecord): void {
  if (typeof window === 'undefined') return;
  const existing = getMockExams().filter((m) => m.id !== record.id);
  localStorage.setItem(MOCK_EXAMS_KEY, JSON.stringify([record, ...existing]));
}

export function deleteMockExam(id: string): void {
  if (typeof window === 'undefined') return;
  const filtered = getMockExams().filter((m) => m.id !== id);
  localStorage.setItem(MOCK_EXAMS_KEY, JSON.stringify(filtered));
}

export function deleteVocabCard(id: string): void {
  if (typeof window === 'undefined') return;
  const filtered = getVocabCards().filter((c) => c.id !== id);
  localStorage.setItem(VOCAB_DECK_KEY, JSON.stringify(filtered));
  emitStorageMutation({ type: 'delete_vocab', id });
}

export const DEFAULT_STUDY_GOAL: StudyGoal = {
  targetBand: 7.5,
  examDate: '',
  dailyTargetSessions: 2,
};

export function getStudyGoal(): StudyGoal {
  if (typeof window === 'undefined') return DEFAULT_STUDY_GOAL;
  try {
    const raw = localStorage.getItem(STUDY_GOAL_KEY);
    if (!raw) return DEFAULT_STUDY_GOAL;
    const parsed = JSON.parse(raw) as Partial<StudyGoal>;
    return {
      targetBand: typeof parsed.targetBand === 'number' ? parsed.targetBand : 7.5,
      examDate: typeof parsed.examDate === 'string' ? parsed.examDate : '',
      dailyTargetSessions:
        typeof parsed.dailyTargetSessions === 'number' ? parsed.dailyTargetSessions : 2,
    };
  } catch {
    return DEFAULT_STUDY_GOAL;
  }
}

export function saveStudyGoal(goal: StudyGoal): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STUDY_GOAL_KEY, JSON.stringify(goal));
  emitStorageMutation({ type: 'upsert_profile' });
}

export function getPlacementResult(): PlacementResult | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(PLACEMENT_RESULT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PlacementResult;
    if (typeof parsed.estimatedBand !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function savePlacementResult(result: PlacementResult): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(PLACEMENT_RESULT_KEY, JSON.stringify(result));
  emitStorageMutation({ type: 'upsert_profile' });
}

export function isOnboardingDone(): boolean {
  if (typeof window === 'undefined') return true;
  return localStorage.getItem(ONBOARDING_DONE_KEY) === '1';
}

export function setOnboardingDone(done = true): void {
  if (typeof window === 'undefined') return;
  if (done) {
    localStorage.setItem(ONBOARDING_DONE_KEY, '1');
  } else {
    localStorage.removeItem(ONBOARDING_DONE_KEY);
  }
  emitStorageMutation({ type: 'upsert_profile' });
}

export function applyHydratedCloudData(payload: {
  speakingSessions: SpeakingSession[];
  writingSessions: WritingSession[];
  readingSessions: ReadingSession[];
  listeningSessions: ListeningSession[];
  vocabCards: VocabCard[];
  studyGoal: StudyGoal;
  placementResult: PlacementResult | null;
  onboardingDone: boolean;
}): void {
  if (typeof window === 'undefined') return;
  suppressMutationEvents = true;
  try {
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(payload.speakingSessions));
    localStorage.setItem(WRITING_SESSIONS_KEY, JSON.stringify(payload.writingSessions));
    localStorage.setItem(READING_SESSIONS_KEY, JSON.stringify(payload.readingSessions));
    localStorage.setItem(LISTENING_SESSIONS_KEY, JSON.stringify(payload.listeningSessions));
    localStorage.setItem(VOCAB_DECK_KEY, JSON.stringify(payload.vocabCards));
    localStorage.setItem(STUDY_GOAL_KEY, JSON.stringify(payload.studyGoal));
    if (payload.placementResult) {
      localStorage.setItem(PLACEMENT_RESULT_KEY, JSON.stringify(payload.placementResult));
    } else {
      localStorage.removeItem(PLACEMENT_RESULT_KEY);
    }
    if (payload.onboardingDone) {
      localStorage.setItem(ONBOARDING_DONE_KEY, '1');
    } else {
      localStorage.removeItem(ONBOARDING_DONE_KEY);
    }
  } finally {
    suppressMutationEvents = false;
  }
  emitCloudSynced();
}

export function clearAllLocalPracticeData(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(SESSIONS_KEY);
  localStorage.removeItem(WRITING_SESSIONS_KEY);
  localStorage.removeItem(READING_SESSIONS_KEY);
  localStorage.removeItem(LISTENING_SESSIONS_KEY);
  localStorage.removeItem(MOCK_EXAMS_KEY);
  localStorage.removeItem(VOCAB_DECK_KEY);
  localStorage.removeItem(STUDY_GOAL_KEY);
  localStorage.removeItem(PLACEMENT_RESULT_KEY);
  localStorage.removeItem(ONBOARDING_DONE_KEY);
  emitCloudSynced();
}

export function exportBackupPayload(): BackupPayload {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    app: 'SpeakPrep AI',
    data: {
      speakingSessions: getSessions(),
      writingSessions: getWritingSessions(),
      readingSessions: getReadingSessions(),
      listeningSessions: getListeningSessions(),
      vocabCards: getVocabCards(),
      studyGoal: getStudyGoal(),
      placementResult: getPlacementResult(),
      onboardingDone: isOnboardingDone(),
    },
  };
}

export function downloadBackupJson(): void {
  if (typeof window === 'undefined') return;
  const payload = exportBackupPayload();
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `speakprep-backup-${getLocalDateKey()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function mergeById<T extends { id: string; createdAt: string }>(
  existing: T[],
  incoming: T[]
): T[] {
  const map = new Map<string, T>();
  for (const item of existing) {
    if (item && typeof item.id === 'string') map.set(item.id, item);
  }
  for (const item of incoming) {
    if (item && typeof item.id === 'string' && !map.has(item.id)) {
      map.set(item.id, item);
    }
  }
  return [...map.values()].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

function mergeVocab(existing: VocabCard[], incoming: VocabCard[]): VocabCard[] {
  const seen = new Set(
    existing.map((c) => `${c.kind}::${c.term.trim().toLowerCase()}`)
  );
  const result = [...existing];
  for (const item of incoming) {
    if (!item || typeof item.term !== 'string') continue;
    const key = `${item.kind}::${item.term.trim().toLowerCase()}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push(item);
    }
  }
  return result.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function importBackupPayload(
  raw: unknown,
  mode: 'merge' | 'replace'
): {
  importedCounts: {
    speaking: number;
    writing: number;
    reading: number;
    listening: number;
    vocab: number;
  };
} {
  if (!raw || typeof raw !== 'object' || !('data' in raw)) {
    throw new Error('Format file backup tidak valid.');
  }

  const candidate = raw as Partial<BackupPayload>;
  if (candidate.app !== 'SpeakPrep AI' || !candidate.data || typeof candidate.data !== 'object') {
    throw new Error('File ini bukan backup resmi SpeakPrep AI.');
  }

  const d = candidate.data;
  const incomingSpeaking = Array.isArray(d.speakingSessions) ? d.speakingSessions : [];
  const incomingWriting = Array.isArray(d.writingSessions) ? d.writingSessions : [];
  const incomingReading = Array.isArray(d.readingSessions) ? d.readingSessions : [];
  const incomingListening = Array.isArray(d.listeningSessions) ? d.listeningSessions : [];
  const incomingVocab = Array.isArray(d.vocabCards) ? d.vocabCards : [];

  if (typeof window !== 'undefined') {
    suppressMutationEvents = true;
    try {
      if (mode === 'replace') {
        localStorage.setItem(SESSIONS_KEY, JSON.stringify(incomingSpeaking));
        localStorage.setItem(WRITING_SESSIONS_KEY, JSON.stringify(incomingWriting));
        localStorage.setItem(READING_SESSIONS_KEY, JSON.stringify(incomingReading));
        localStorage.setItem(LISTENING_SESSIONS_KEY, JSON.stringify(incomingListening));
        localStorage.setItem(VOCAB_DECK_KEY, JSON.stringify(incomingVocab));
        if (d.studyGoal) saveStudyGoal(d.studyGoal);
        if (d.placementResult) savePlacementResult(d.placementResult);
        if (typeof d.onboardingDone === 'boolean') setOnboardingDone(d.onboardingDone);
      } else {
        localStorage.setItem(
          SESSIONS_KEY,
          JSON.stringify(mergeById(getSessions(), incomingSpeaking))
        );
        localStorage.setItem(
          WRITING_SESSIONS_KEY,
          JSON.stringify(mergeById(getWritingSessions(), incomingWriting))
        );
        localStorage.setItem(
          READING_SESSIONS_KEY,
          JSON.stringify(mergeById(getReadingSessions(), incomingReading))
        );
        localStorage.setItem(
          LISTENING_SESSIONS_KEY,
          JSON.stringify(mergeById(getListeningSessions(), incomingListening))
        );
        localStorage.setItem(
          VOCAB_DECK_KEY,
          JSON.stringify(mergeVocab(getVocabCards(), incomingVocab))
        );
        if (d.placementResult && !getPlacementResult()) {
          savePlacementResult(d.placementResult);
        }
        if (d.studyGoal && localStorage.getItem(STUDY_GOAL_KEY) === null) {
          saveStudyGoal(d.studyGoal);
        }
        if (d.onboardingDone) setOnboardingDone(true);
      }
    } finally {
      suppressMutationEvents = false;
    }

    emitStorageMutation({ type: 'full_push', replaceAll: mode === 'replace' });
  }

  return {
    importedCounts: {
      speaking: incomingSpeaking.length,
      writing: incomingWriting.length,
      reading: incomingReading.length,
      listening: incomingListening.length,
      vocab: incomingVocab.length,
    },
  };
}

export function buildHeatmapData(sessions: TrackableSession[], totalDays = 140): HeatmapDay[] {
  const byDate = new Map<string, TrackableSession[]>();
  for (const s of sessions) {
    const key = s.dateKey || getLocalDateKey(new Date(s.createdAt));
    const list = byDate.get(key) ?? [];
    list.push(s);
    byDate.set(key, list);
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const days: HeatmapDay[] = [];
  for (let i = totalDays - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const dateKey = getLocalDateKey(d);
    const daySessions = byDate.get(dateKey) ?? [];
    const count = daySessions.length;

    let level: 0 | 1 | 2 | 3 | 4 = 0;
    if (count === 1) level = 1;
    else if (count === 2) level = 2;
    else if (count === 3) level = 3;
    else if (count >= 4) level = 4;

    const avgBand =
      count > 0
        ? Math.round(
            (daySessions.reduce((acc, s) => acc + s.evaluation.overallBand, 0) / count) * 2
          ) / 2
        : undefined;

    days.push({ date: dateKey, count, level, avgBand });
  }
  return days;
}

export function calculateStreak(sessions: TrackableSession[]): number {
  if (sessions.length === 0) return 0;
  const practicedDates = new Set(
    sessions.map((s) => s.dateKey || getLocalDateKey(new Date(s.createdAt)))
  );

  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);

  // If user hasn't practiced today yet, check starting from yesterday
  if (!practicedDates.has(getLocalDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!practicedDates.has(getLocalDateKey(cursor))) {
      return 0;
    }
  }

  let streak = 0;
  while (practicedDates.has(getLocalDateKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
