import type { Card } from './types';

/** In a browser everything is fetched when it is needed, to keep the first visit light. */
export function builtInDeck(_bookId: string): Card[] | null {
  return null;
}

export function builtInNames(_language: string): unknown {
  return null;
}

export function builtInPainting(_bookId: string): number | null {
  return null;
}
