export type SpeakingPart = 1 | 2 | 3;

export type PracticeMode = 'part1' | 'part2' | 'part3' | 'full';

export type CoachPersona = 'buddy' | 'coach' | 'strict';

export interface SpeakingQuestion {
  id: string;
  part: SpeakingPart;
  topic: string;
  prompt: string;
  cueCardPoints?: string[];
  followUpQuestions?: string[];
}

export interface CriterionScore {
  score: number; // 0.0 - 9.0 in 0.5 increments
  feedbackId: string; // Penjelasan dalam Bahasa Indonesia
  feedbackEn: string; // Brief English summary
}

export interface SentenceUpgrade {
  original: string;
  upgraded: string;
  explanationId: string;
  targetBand: string; // e.g., "Band 8.0+"
}

export interface SpeakingEvaluation {
  overallBand: number;
  transcript: string;
  criteria: {
    fluencyCoherence: CriterionScore;
    lexicalResource: CriterionScore;
    grammaticalRange: CriterionScore;
    pronunciation: CriterionScore;
  };
  strengthsId: string[];
  improvementsId: string[];
  sentenceUpgrades: SentenceUpgrade[];
  modelAnswer: string;
}

export interface SpeakingSession {
  id: string;
  createdAt: string; // ISO timestamp
  dateKey: string; // YYYY-MM-DD in local time
  mode: PracticeMode;
  persona?: CoachPersona;
  topic: string;
  durationSeconds: number;
  questions: SpeakingQuestion[];
  evaluation: SpeakingEvaluation;
  cloudAudioPath?: string;
}

export interface HeatmapDay {
  date: string; // YYYY-MM-DD
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
  avgBand?: number;
}

export type TalkVibe = 'sarcastic' | 'chill' | 'savage';

export type TalkLanguageMode = 'auto' | 'en' | 'id';

export type MascotMood = 'neutral' | 'happy' | 'sarcastic' | 'annoyed' | 'shocked';

export interface TalkPronunciationNote {
  word: string;
  issueId: string;
  howToSay: string;
}

export interface TalkVocabUpgrade {
  said: string;
  better: string;
  commentId: string;
}

export interface TalkTurnResponse {
  userTranscript: string;
  aiReply: string;
  replyLang: 'en' | 'id';
  mood: MascotMood;
  roastNoteId: string;
  pronunciationRating: 'Mantap' | 'Lumayan' | 'Perlu Poles';
  pronunciationNotes: TalkPronunciationNote[];
  vocabUpgrades: TalkVocabUpgrade[];
}

export interface TalkHistoryItem {
  role: 'user' | 'ai';
  text: string;
  replyLang?: 'en' | 'id';
  mood?: MascotMood;
  roastNoteId?: string;
  pronunciationRating?: 'Mantap' | 'Lumayan' | 'Perlu Poles';
  pronunciationNotes?: TalkPronunciationNote[];
  vocabUpgrades?: TalkVocabUpgrade[];
}

export type VocabCardKind = 'vocab' | 'pronunciation';

export interface VocabCard {
  id: string;
  kind: VocabCardKind;
  term: string;
  original?: string;
  phonetic?: string;
  noteId: string;
  source: 'talk' | 'speaking' | 'writing' | 'reading' | 'listening' | 'manual';
  mastered: boolean;
  createdAt: string;
  srsIntervalDays?: number;
  srsEaseFactor?: number;
  srsRepetitions?: number;
  srsNextReviewAt?: string;
  srsLastReviewedAt?: string;
}

export interface StudyGoal {
  targetBand: number;
  examDate: string; // YYYY-MM-DD or ''
  dailyTargetSessions: number;
}

export type WritingTaskType = 'task1' | 'task2';

export interface WritingPromptItem {
  taskType: WritingTaskType;
  topic: string;
  prompt: string;
  minWords: number;
  recommendedMinutes: number;
  tipsId: string[];
}

export interface WritingEvaluation {
  overallBand: number;
  wordCount: number;
  criteria: {
    taskAchievement: CriterionScore;
    coherenceCohesion: CriterionScore;
    lexicalResource: CriterionScore;
    grammaticalRange: CriterionScore;
  };
  strengthsId: string[];
  improvementsId: string[];
  sentenceUpgrades: SentenceUpgrade[];
  modelEssay: string;
}

export interface WritingSession {
  id: string;
  createdAt: string;
  dateKey: string;
  taskType: WritingTaskType;
  topic: string;
  prompt: string;
  essay: string;
  hasChartImage?: boolean;
  durationSeconds: number;
  evaluation: WritingEvaluation;
}

export interface ReadingSession {
  id: string;
  createdAt: string;
  dateKey: string;
  passageId: string;
  title: string;
  level: 'easy' | 'medium' | 'hard';
  topic: string;
  durationSeconds: number;
  totalQuestions: number;
  correctCount: number;
  evaluation: {
    overallBand: number;
  };
}

export interface ListeningSession {
  id: string;
  createdAt: string;
  dateKey: string;
  setId: string;
  title: string;
  part: 1 | 2 | 3 | 4;
  level: 'easy' | 'medium' | 'hard';
  topic: string;
  accent: string;
  durationSeconds: number;
  totalQuestions: number;
  correctCount: number;
  evaluation: {
    overallBand: number;
  };
}

export interface PlacementResult {
  completedAt: string;
  score: number;
  total: number;
  estimatedBand: number;
  skillBreakdown: Record<'reading' | 'listening' | 'writing' | 'speaking', { correct: number; total: number }>;
}

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  app: 'SpeakPrep AI';
  data: {
    speakingSessions: SpeakingSession[];
    writingSessions: WritingSession[];
    readingSessions: ReadingSession[];
    listeningSessions: ListeningSession[];
    vocabCards: VocabCard[];
    studyGoal: StudyGoal;
    placementResult?: PlacementResult | null;
    onboardingDone?: boolean;
  };
}

export interface ShadowingWordFeedback {
  word: string;
  status: 'good' | 'close' | 'needs_work';
  tipId?: string;
}

export interface ShadowingEvaluation {
  overallScore: number;
  bandEquivalent: number;
  heardTranscript: string;
  wordFeedback: ShadowingWordFeedback[];
  intonationNoteId: string;
  nextTipId: string;
}

export interface MockExamRecord {
  id: string;
  createdAt: string;
  dateKey: string;
  overallBand: number;
  listeningBand: number;
  readingBand: number;
  writingBand: number;
  speakingBand: number;
  listeningTitle: string;
  readingTitle: string;
  writingTopic: string;
  speakingTopic: string;
  sessionIds: {
    listeningId: string;
    readingId: string;
    writingId: string;
    speakingId: string;
  };
}
