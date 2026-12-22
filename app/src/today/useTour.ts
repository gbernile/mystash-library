import { useCallback } from 'react';

import { useLibrary } from '../content/LibraryProvider';
import { today } from '../progress/days';
import { useProgress } from '../progress/ProgressProvider';
import { useStories } from '../sources/StoriesProvider';
import { chooseBooks, chooseCard } from './chooseTour';

/** Returns today's three card IDs, choosing them on the first visit of the day. */
export function useTour() {
  const { books, getDeck } = useLibrary();
  const { tour, setTour, readIds, readPerBook } = useProgress();
  const { windowFor } = useStories();

  return useCallback(async () => {
    if (tour?.day === today()) return tour.ids;
    const decks = await Promise.all(chooseBooks(books, readPerBook, today()).map((b) => getDeck(b.id)));
    const ids = decks.flatMap((cards) => chooseCard(cards, readIds, (c) => windowFor(c).state === 'open', today())?.id ?? []);
    // Offline we may find fewer than three; don't fix those for the whole day.
    if (ids.length === 3) setTour(ids);
    return ids;
  }, [tour, books, readPerBook, readIds, getDeck, windowFor, setTour]);
}
