import { useState } from 'react';

import type { Walk } from '../navigation/routes';
import { useProgress } from '../progress/ProgressProvider';
import { bookIdOf } from './library';
import { useLibrary } from './LibraryProvider';
import { useDeck } from './useDeck';

/**
 * An idea, and its place in the list of ideas being walked through. Someone who comes by a link to
 * another reader's day or collection walks through the book instead.
 */
export function useWalk(id: string, walk: Walk) {
  const { byId } = useLibrary();
  const { cards, loading } = useDeck(bookIdOf(id));
  const { kept, tour } = useProgress();
  // Fixed on arrival, so un-keeping an idea doesn't pull it from under the reader
  const [fixed] = useState(() => {
    const list = walk === 'kept' ? kept.map((k) => k.id) : walk === 'today' ? tour?.ids : undefined;
    return list?.includes(id) ? list : null;
  });
  const ids = fixed ?? cards.map((c) => c.id);
  return {
    ids,
    walk: fixed ? walk : ('book' as const),
    at: ids.indexOf(id),
    card: cards.find((c) => c.id === id),
    book: byId.get(bookIdOf(id)),
    loading,
    /** The book is in the museum, but its ideas can't be fetched. */
    offline: !loading && !cards.length && byId.has(bookIdOf(id)),
  };
}
