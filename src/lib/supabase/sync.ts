import type { SupabaseClient } from '@supabase/supabase-js';
import {
  applyHydratedCloudData,
  DEFAULT_STUDY_GOAL,
  getListeningSessions,
  getPlacementResult,
  getReadingSessions,
  getSessions,
  getStudyGoal,
  getVocabCards,
  getWritingSessions,
  isOnboardingDone,
  PracticeSkill,
  StorageMutationDetail,
} from '@/lib/storage';
import {
  ListeningSession,
  PlacementResult,
  ReadingSession,
  SpeakingSession,
  StudyGoal,
  VocabCard,
  WritingSession,
} from '@/types/ielts';

interface CloudProfileRow {
  user_id: string;
  display_name: string | null;
  study_goal: StudyGoal | null;
  placement_result: PlacementResult | null;
  onboarding_done: boolean;
}

interface CloudSessionRow {
  id: string;
  user_id: string;
  skill: PracticeSkill;
  date_key: string;
  overall_band: number;
  payload: SpeakingSession | WritingSession | ReadingSession | ListeningSession;
  created_at: string;
}

interface CloudVocabRow {
  id: string;
  user_id: string;
  kind: 'vocab' | 'pronunciation';
  term: string;
  mastered: boolean;
  payload: VocabCard;
  created_at: string;
}

type AnyPracticeSession =
  | SpeakingSession
  | WritingSession
  | ReadingSession
  | ListeningSession;

function toSessionRow(
  userId: string,
  skill: PracticeSkill,
  session: AnyPracticeSession
): CloudSessionRow {
  return {
    id: session.id,
    user_id: userId,
    skill,
    date_key: session.dateKey,
    overall_band: session.evaluation.overallBand,
    payload: session,
    created_at: session.createdAt,
  };
}

function toVocabRow(userId: string, card: VocabCard): CloudVocabRow {
  return {
    id: card.id,
    user_id: userId,
    kind: card.kind,
    term: card.term,
    mastered: card.mastered,
    payload: card,
    created_at: card.createdAt,
  };
}

function mergeSessionLists<T extends { id: string; createdAt: string }>(
  cloudList: T[],
  localList: T[]
): { merged: T[]; localOnly: T[] } {
  const map = new Map<string, T>();
  for (const item of cloudList) {
    map.set(item.id, item);
  }
  const localOnly: T[] = [];
  for (const item of localList) {
    if (!map.has(item.id)) {
      map.set(item.id, item);
      localOnly.push(item);
    }
  }
  const merged = [...map.values()].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  return { merged, localOnly };
}

function mergeVocabLists(
  cloudCards: VocabCard[],
  localCards: VocabCard[]
): { merged: VocabCard[]; toUpsert: VocabCard[] } {
  const byId = new Map<string, VocabCard>();
  const byTermKey = new Map<string, VocabCard>();
  const toUpsert: VocabCard[] = [];

  for (const card of cloudCards) {
    byId.set(card.id, card);
    byTermKey.set(`${card.kind}::${card.term.trim().toLowerCase()}`, card);
  }

  for (const local of localCards) {
    const termKey = `${local.kind}::${local.term.trim().toLowerCase()}`;
    const matchById = byId.get(local.id);
    const matchByTerm = byTermKey.get(termKey);
    const existing = matchById ?? matchByTerm;

    if (!existing) {
      byId.set(local.id, local);
      byTermKey.set(termKey, local);
      toUpsert.push(local);
    } else if (local.mastered && !existing.mastered) {
      const upgraded = { ...existing, mastered: true };
      byId.set(existing.id, upgraded);
      byTermKey.set(termKey, upgraded);
      toUpsert.push(upgraded);
    }
  }

  const merged = [...byId.values()].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  return { merged, toUpsert };
}

export async function syncOnLogin(
  supabase: SupabaseClient,
  userId: string,
  displayName?: string
): Promise<void> {
  const [profileRes, sessionsRes, vocabRes] = await Promise.all([
    supabase
      .from('user_profiles')
      .select('user_id, display_name, study_goal, placement_result, onboarding_done')
      .eq('user_id', userId)
      .maybeSingle(),
    supabase
      .from('practice_sessions')
      .select('id, user_id, skill, date_key, overall_band, payload, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    supabase
      .from('vocab_cards')
      .select('id, user_id, kind, term, mastered, payload, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
  ]);

  if (profileRes.error) throw new Error(profileRes.error.message);
  if (sessionsRes.error) throw new Error(sessionsRes.error.message);
  if (vocabRes.error) throw new Error(vocabRes.error.message);

  const cloudProfile = profileRes.data as CloudProfileRow | null;
  const cloudSessionRows = (sessionsRes.data ?? []) as CloudSessionRow[];
  const cloudVocabRows = (vocabRes.data ?? []) as CloudVocabRow[];

  const cloudSpeaking = cloudSessionRows
    .filter((r) => r.skill === 'speaking')
    .map((r) => r.payload as SpeakingSession);
  const cloudWriting = cloudSessionRows
    .filter((r) => r.skill === 'writing')
    .map((r) => r.payload as WritingSession);
  const cloudReading = cloudSessionRows
    .filter((r) => r.skill === 'reading')
    .map((r) => r.payload as ReadingSession);
  const cloudListening = cloudSessionRows
    .filter((r) => r.skill === 'listening')
    .map((r) => r.payload as ListeningSession);

  const cloudVocab = cloudVocabRows.map((r) => ({
    ...r.payload,
    mastered: r.mastered,
  }));

  const localSpeaking = getSessions();
  const localWriting = getWritingSessions();
  const localReading = getReadingSessions();
  const localListening = getListeningSessions();
  const localVocab = getVocabCards();
  const localGoal = getStudyGoal();
  const localPlacement = getPlacementResult();
  const localOnboarding = isOnboardingDone();

  const speakingMerged = mergeSessionLists(cloudSpeaking, localSpeaking);
  const writingMerged = mergeSessionLists(cloudWriting, localWriting);
  const readingMerged = mergeSessionLists(cloudReading, localReading);
  const listeningMerged = mergeSessionLists(cloudListening, localListening);
  const vocabMerged = mergeVocabLists(cloudVocab, localVocab);

  const mergedGoal = cloudProfile?.study_goal ?? localGoal ?? DEFAULT_STUDY_GOAL;
  const mergedPlacement = cloudProfile?.placement_result ?? localPlacement ?? null;
  const mergedOnboarding = Boolean(cloudProfile?.onboarding_done || localOnboarding);

  const sessionsToUpsert: CloudSessionRow[] = [
    ...speakingMerged.localOnly.map((s) => toSessionRow(userId, 'speaking', s)),
    ...writingMerged.localOnly.map((s) => toSessionRow(userId, 'writing', s)),
    ...readingMerged.localOnly.map((s) => toSessionRow(userId, 'reading', s)),
    ...listeningMerged.localOnly.map((s) => toSessionRow(userId, 'listening', s)),
  ];

  if (sessionsToUpsert.length > 0) {
    const { error } = await supabase
      .from('practice_sessions')
      .upsert(sessionsToUpsert, { onConflict: 'user_id,id' });
    if (error) throw new Error(error.message);
  }

  if (vocabMerged.toUpsert.length > 0) {
    const { error } = await supabase.from('vocab_cards').upsert(
      vocabMerged.toUpsert.map((c) => toVocabRow(userId, c)),
      { onConflict: 'user_id,id' }
    );
    if (error) throw new Error(error.message);
  }

  const needsProfilePush =
    !cloudProfile ||
    (!cloudProfile.placement_result && Boolean(localPlacement)) ||
    (!cloudProfile.onboarding_done && localOnboarding);

  if (needsProfilePush) {
    const { error } = await supabase.from('user_profiles').upsert(
      {
        user_id: userId,
        display_name: cloudProfile?.display_name ?? displayName ?? null,
        study_goal: mergedGoal,
        placement_result: mergedPlacement,
        onboarding_done: mergedOnboarding,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );
    if (error) throw new Error(error.message);
  }

  applyHydratedCloudData({
    speakingSessions: speakingMerged.merged,
    writingSessions: writingMerged.merged,
    readingSessions: readingMerged.merged,
    listeningSessions: listeningMerged.merged,
    vocabCards: vocabMerged.merged,
    studyGoal: mergedGoal,
    placementResult: mergedPlacement,
    onboardingDone: mergedOnboarding,
  });
}

export async function pushStorageMutation(
  supabase: SupabaseClient,
  userId: string,
  detail: StorageMutationDetail
): Promise<void> {
  if (detail.type === 'upsert_session') {
    const { error } = await supabase
      .from('practice_sessions')
      .upsert(toSessionRow(userId, detail.skill, detail.session), {
        onConflict: 'user_id,id',
      });
    if (error) throw new Error(error.message);
    return;
  }

  if (detail.type === 'delete_session') {
    const { error } = await supabase
      .from('practice_sessions')
      .delete()
      .eq('user_id', userId)
      .eq('id', detail.id);
    if (error) throw new Error(error.message);
    return;
  }

  if (detail.type === 'upsert_vocab') {
    const { error } = await supabase
      .from('vocab_cards')
      .upsert(toVocabRow(userId, detail.card), { onConflict: 'user_id,id' });
    if (error) throw new Error(error.message);
    return;
  }

  if (detail.type === 'delete_vocab') {
    const { error } = await supabase
      .from('vocab_cards')
      .delete()
      .eq('user_id', userId)
      .eq('id', detail.id);
    if (error) throw new Error(error.message);
    return;
  }

  if (detail.type === 'upsert_profile') {
    const { error } = await supabase.from('user_profiles').upsert(
      {
        user_id: userId,
        study_goal: getStudyGoal(),
        placement_result: getPlacementResult(),
        onboarding_done: isOnboardingDone(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );
    if (error) throw new Error(error.message);
    return;
  }

  if (detail.type === 'full_push') {
    if (detail.replaceAll) {
      await Promise.all([
        supabase.from('practice_sessions').delete().eq('user_id', userId),
        supabase.from('vocab_cards').delete().eq('user_id', userId),
      ]);
    }

    const allSessions: CloudSessionRow[] = [
      ...getSessions().map((s) => toSessionRow(userId, 'speaking', s)),
      ...getWritingSessions().map((s) => toSessionRow(userId, 'writing', s)),
      ...getReadingSessions().map((s) => toSessionRow(userId, 'reading', s)),
      ...getListeningSessions().map((s) => toSessionRow(userId, 'listening', s)),
    ];
    const allVocab = getVocabCards().map((c) => toVocabRow(userId, c));

    if (allSessions.length > 0) {
      const { error } = await supabase
        .from('practice_sessions')
        .upsert(allSessions, { onConflict: 'user_id,id' });
      if (error) throw new Error(error.message);
    }

    if (allVocab.length > 0) {
      const { error } = await supabase
        .from('vocab_cards')
        .upsert(allVocab, { onConflict: 'user_id,id' });
      if (error) throw new Error(error.message);
    }

    const { error: profileError } = await supabase.from('user_profiles').upsert(
      {
        user_id: userId,
        study_goal: getStudyGoal(),
        placement_result: getPlacementResult(),
        onboarding_done: isOnboardingDone(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );
    if (profileError) throw new Error(profileError.message);
  }
}
