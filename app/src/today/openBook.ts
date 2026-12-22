import { useCallback } from 'react';

import { useLibrary } from '../content/LibraryProvider';
import { useNav } from '../navigation/routes';
import { useProgress } from '../progress/ProgressProvider';

/** Opens a book at the first idea you haven't read, or its list of ideas once you've read them all. */
export function useOpenBook() {
  const nav = useNav();
  const { getDeck } = useLibrary();
  const { readIds } = useProgress();
  return useCallback(
    async (bookId: string) => {
      const next = (await getDeck(bookId)).find((c) => !readIds.has(c.id));
      if (next) nav.navigate('Idea', { id: next.id, walk: 'book' });
      else nav.navigate('Ideas', { bookId });
    },
    [getDeck, nav, readIds],
  );
}
