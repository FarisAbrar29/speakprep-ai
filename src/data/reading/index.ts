import type { ReadingPassage } from '@/data/ieltsContentTypes';
import urbanBees from './passage-urban-bees.json';
import sleepScience from './passage-sleep-science.json';
import materials from './passage-materials-future.json';
import deepOcean from './passage-deep-ocean.json';
import nightTrains from './passage-night-trains.json';
import habits from './passage-habits.json';
import languageRevival from './passage-language-revival.json';
import traffic from './passage-traffic.json';

export const READING_PASSAGES: ReadingPassage[] = [
  urbanBees,
  sleepScience,
  materials,
  deepOcean,
  nightTrains,
  habits,
  languageRevival,
  traffic,
] as unknown as ReadingPassage[];

export function getReadingPassage(id: string): ReadingPassage | undefined {
  return READING_PASSAGES.find((passage) => passage.id === id);
}
