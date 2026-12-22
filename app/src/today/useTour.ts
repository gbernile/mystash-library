import { useCallback } from 'react';

import { useLibrary } from '../content/LibraryProvider';
import { today } from '../progress/days';
import { useProgress } from '../progress/ProgressProvider';
import { useStories } from '../sources/StoriesProvider';
import { chooseBooks, chooseCard, chooseSpares } from './chooseTour';

/** Returns today's three card IDs, choosing them on the first visit of the day. */
export function useTour() {
  const { books, getDeck } = useLibrary();
  const { tour, setTour, readIds, readPerBook } = useProgress();
  const { whenReady } = useStories();

  return useCallback(async () => {
    if (tour?.day === today()) return tour.ids;
    const [hasStory, ...decks] = await Promise.all([
      whenReady(),
      ...chooseBooks(books, readPerBook, today()).map((b) => getDeck(b.id)),
    ]);
    const ids = decks.flatMap((cards) => chooseCard(cards, readIds, hasStory, today())?.id ?? []);
    if (ids.length === 3 && !decks.flat().some((c) => ids.includes(c.id) && hasStory(c))) {
      // One of the day's works should have today's news outside its window, if any book can offer that
      const spares = await Promise.all(chooseSpares(books, readPerBook, today()).map((b) => getDeck(b.id)));
      const timely = spares.flat().find((c) => !readIds.has(c.id) && hasStory(c));
      if (timely) ids[2] = timely.id;
    }
    // Offline we may find fewer than three; don't fix those for the whole day.
    if (ids.length === 3) setTour(ids);
    return ids;
  }, [tour, books, readPerBook, readIds, getDeck, whenReady, setTour]);
}
