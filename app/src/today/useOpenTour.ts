import { useNav } from '../navigation/routes';
import { today } from '../progress/days';
import { useProgress } from '../progress/ProgressProvider';
import { useTour } from './useTour';

/** Today's three works: how many have been seen, and a way in at the first one that hasn't. */
export function useOpenTour() {
  const nav = useNav();
  const { readIds, tour } = useProgress();
  const startTour = useTour();
  const seen = tour?.day === today() ? tour.ids.filter((id) => readIds.has(id)).length : 0;

  /** Finds the work to open, or nothing when today's books can't be reached. */
  const find = async () => {
    const ids = await startTour();
    return ids.find((id) => !readIds.has(id)) ?? ids[0];
  };
  const open = (id: string) => nav.navigate('Idea', { id, walk: 'today' });
  return { seen, find, open };
}
