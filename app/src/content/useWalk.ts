import { useState } from 'react';

import type { Walk } from '../navigation/routes';
import { useProgress } from '../progress/ProgressProvider';
import { bookIdOf } from './library';
import { useLibrary } from './LibraryProvider';
import { useDeck } from './useDeck';

/** An idea, and its place in the list of ideas being walked through. */
export function useWalk(id: string, walk: Walk) {
  const { byId } = useLibrary();
  const { cards, loading } = useDeck(bookIdOf(id));
  const { kept, tour } = useProgress();
  // Fixed on arrival, so un-keeping an idea doesn't pull it from under the reader
  const [fixed] = useState(() => (walk === 'kept' ? kept.map((k) => k.id) : walk === 'today' ? (tour?.ids ?? [id]) : null));
  const ids = fixed ?? cards.map((c) => c.id);
  return { ids, at: ids.indexOf(id), card: cards.find((c) => c.id === id), book: byId.get(bookIdOf(id)), loading };
}
