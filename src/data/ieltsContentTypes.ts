export type ContentLevel = 'easy' | 'medium' | 'hard';

export type CambridgeQuestionType =
  | 'true-false-not-given'
  | 'yes-no-not-given'
  | 'multiple-choice-single'
  | 'multiple-choice-multiple'
  | 'matching-headings'
  | 'matching-information'
  | 'sentence-completion'
  | 'short-answer'
  | 'form-completion'
  | 'note-completion'
  | 'table-completion';

export interface CambridgeQuestionOption {
  id: string;
  text: string;
}

export interface CambridgeQuestion {
  id: string;
  number: number;
  type: CambridgeQuestionType;
  prompt: string;
  answer: string | string[];
  acceptedAnswers?: string[];
  options?: CambridgeQuestionOption[];
  wordLimit?: number;
  explanation: string;
  optionNotes?: Record<string, string>;
  evidence?: string;
  notGivenNote?: string;
  matchingOptions?: string[];
  paragraphLabels?: string[];
}

export interface ReadingParagraph {
  label: string;
  text: string;
}

export interface ReadingPassage {
  id: string;
  skill: 'reading';
  title: string;
  level: ContentLevel;
  topic: string;
  minutes: number;
  bandTarget: number;
  source: 'original';
  cambridgeStyle: true;
  vocabIds: string[];
  paragraphs: ReadingParagraph[];
  questions: CambridgeQuestion[];
}

export interface ListeningLine {
  speaker: string;
  text: string;
  marker?: string;
}

export interface ListeningSet {
  id: string;
  skill: 'listening';
  title: string;
  level: ContentLevel;
  part: 1 | 2 | 3 | 4;
  topic: string;
  minutes: number;
  bandTarget: number;
  source: 'original';
  cambridgeStyle: true;
  vocabIds: string[];
  script: ListeningLine[];
  questions: CambridgeQuestion[];
}

export interface PlacementQuestion {
  id: string;
  number: number;
  skill: 'reading' | 'listening' | 'writing' | 'speaking';
  level: ContentLevel;
  type: CambridgeQuestionType;
  context?: string;
  prompt: string;
  options: CambridgeQuestionOption[];
  answer: string;
  explanation: string;
  evidence?: string;
  optionNotes?: Record<string, string>;
}

export interface PlacementBank {
  id: string;
  title: string;
  description: string;
  questions: PlacementQuestion[];
}
