import type { Card } from './types';

// Every deck and small painting is packed into the phone app, so all ideas open without a connection.
const decks = require.context('../../../decks', false, /\.json$/);
const paintings = require.context('../../../art', false, /-s\.jpg$/);

const deckFiles = new Set(decks.keys());
const paintingFiles = new Set(paintings.keys());

export function builtInDeck(bookId: string): Card[] | null {
  const file = `./${bookId}.json`;
  return deckFiles.has(file) ? (decks(file) as Card[]) : null;
}

export function builtInPainting(bookId: string): number | null {
  const file = `./${bookId}-s.jpg`;
  return paintingFiles.has(file) ? (paintings(file) as number) : null;
}
