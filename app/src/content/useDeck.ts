import { useEffect, useState } from 'react';

import { useLibrary } from './LibraryProvider';
import type { Card } from './types';

export function useDeck(bookId: string): { cards: Card[]; loading: boolean } {
  const { getDeck } = useLibrary();
  const [deck, setDeck] = useState<{ bookId: string; cards: Card[] } | null>(null);
  useEffect(() => {
    let current = true;
    getDeck(bookId).then((cards) => {
      if (current) setDeck({ bookId, cards });
    });
    return () => {
      current = false;
    };
  }, [bookId, getDeck]);
  const cards = deck?.bookId === bookId ? deck.cards : null;
  return { cards: cards ?? [], loading: cards === null };
}
