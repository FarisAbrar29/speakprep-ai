import type { ListeningSet } from '@/data/ieltsContentTypes';
import library from './set-library.json';
import festival from './set-community-festival.json';
import studyProject from './set-study-project.json';
import cities from './set-lecture-cities.json';
import cafe from './set-cafe.json';
import cityTour from './set-city-tour.json';
import fieldTrip from './set-field-trip.json';
import sleepLecture from './set-sleep-lecture.json';

export const LISTENING_SETS: ListeningSet[] = [
  library,
  festival,
  studyProject,
  cities,
  cafe,
  cityTour,
  fieldTrip,
  sleepLecture,
] as unknown as ListeningSet[];

export function getListeningSet(id: string): ListeningSet | undefined {
  return LISTENING_SETS.find((set) => set.id === id);
}
