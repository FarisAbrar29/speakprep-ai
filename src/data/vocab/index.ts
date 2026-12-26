import academicCore from './academic-core.json';
import everydayAcademic from './everyday-academic.json';
import researchAndSociety from './research-and-society.json';
import themeCrimeLaw from './theme-crime-law.json';
import themeEducation from './theme-education.json';
import themeEnvironment from './theme-environment.json';
import themeHealth from './theme-health.json';
import themeMedia from './theme-media.json';
import themePsychology from './theme-psychology.json';
import themeScience from './theme-science.json';
import themeSocietyCulture from './theme-society-culture.json';
import themeTechnology from './theme-technology.json';
import themeTravelTransport from './theme-travel-transport.json';
import themeUrbanPlanning from './theme-urban-planning.json';
import themeWorkEconomy from './theme-work-economy.json';

export interface StarterVocabWord {
  id: string;
  word: string;
  partOfSpeech: string;
  definitionEn: string;
  meaningId: string;
  exampleSentence: string;
  collocations: string[];
  synonyms?: string[];
  topic: string;
  level: string;
  bandTarget: number;
  skillTags: string[];
  isAcademic: boolean;
}

export interface StarterVocabDeck {
  id: string;
  title: string;
  topic: string;
  words: StarterVocabWord[];
}

interface RawDeckFile {
  id: string;
  topic: string;
  words: StarterVocabWord[];
}

function toDeck(raw: RawDeckFile, title: string): StarterVocabDeck {
  return {
    id: raw.id,
    title,
    topic: raw.topic,
    words: raw.words,
  };
}

export const STARTER_VOCAB_DECKS: StarterVocabDeck[] = [
  toDeck(academicCore as RawDeckFile, 'Academic Core'),
  toDeck(everydayAcademic as RawDeckFile, 'Everyday Academic'),
  toDeck(researchAndSociety as RawDeckFile, 'Research & Society'),
  toDeck(themeEducation as RawDeckFile, 'Education'),
  toDeck(themeEnvironment as RawDeckFile, 'Environment'),
  toDeck(themeTechnology as RawDeckFile, 'Technology'),
  toDeck(themeHealth as RawDeckFile, 'Health'),
  toDeck(themeWorkEconomy as RawDeckFile, 'Work & Economy'),
  toDeck(themeSocietyCulture as RawDeckFile, 'Society & Culture'),
  toDeck(themeScience as RawDeckFile, 'Science'),
  toDeck(themeUrbanPlanning as RawDeckFile, 'Urban Planning'),
  toDeck(themeMedia as RawDeckFile, 'Media'),
  toDeck(themeCrimeLaw as RawDeckFile, 'Crime & Law'),
  toDeck(themeTravelTransport as RawDeckFile, 'Travel & Transport'),
  toDeck(themePsychology as RawDeckFile, 'Psychology'),
];

export const ALL_STARTER_WORDS: StarterVocabWord[] = STARTER_VOCAB_DECKS.flatMap(
  (deck) => deck.words
);
