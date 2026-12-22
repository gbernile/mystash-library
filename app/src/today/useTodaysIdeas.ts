import { useEffect, useState } from 'react';

import { bookIdOf } from '../content/library';
import { useLibrary } from '../content/LibraryProvider';
import type { Book, Card } from '../content/types';
import { useTour } from './useTour';

export type Idea = { card: Card; book: Book };

/** Today's three ideas with their books. Undefined while they are being fetched. */
export function useTodaysIdeas(): Idea[] | undefined {
  const { byId, getDeck } = useLibrary();
  const startTour = useTour();
  const [ideas, setIdeas] = useState<Idea[]>();
  useEffect(() => {
    let current = true;
    (async () => {
      const ids = await startTour();
      const found = await Promise.all(
        ids.map(async (id): Promise<Idea[]> => {
          const book = byId.get(bookIdOf(id));
          const card = (await getDeck(bookIdOf(id))).find((c) => c.id === id);
          return card && book ? [{ card, book }] : [];
        }),
      );
      if (current) setIdeas(found.flat());
    })().catch(() => {
      if (current) setIdeas([]);
    });
    return () => {
      current = false;
    };
  }, [startTour, byId, getDeck]);
  return ideas;
}
