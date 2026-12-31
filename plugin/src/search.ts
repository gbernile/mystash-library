import type { Book, Entry, Library } from './types.ts';
import { rootsOf } from './words.ts';

export type Found = { idea: Entry; book: Book; score: number };
export type Filter = { room?: string; book?: string };
/** Words from the translations, for a question in another language: idea, weight, idea, weight… They come before English. */
export type MoreWords = Record<string, number[]>;

const plain = (text: string) => rootsOf(text).join(' ');

/** Books whose title or author contains every word given. */
export function booksNamed(library: Library, name: string): Set<number> {
  const wanted = rootsOf(name);
  const found = new Set<number>();
  library.books.forEach((book, i) => {
    const words = new Set(rootsOf(`${book.title} ${book.author}`));
    if (wanted.length && wanted.every((word) => words.has(word))) found.add(i);
  });
  return found;
}

/** Every idea that has something to do with the question, best first. */
export function search(library: Library, question: string, { room, book }: Filter = {}, more: MoreWords = {}): Found[] {
  const words = [...new Set(rootsOf(question))];
  const books = book ? booksNamed(library, book) : undefined;
  const scores = new Map<number, { sum: number; hits: number }>();
  for (const word of words) {
    const uses = Object.hasOwn(more, word) ? more[word]! : Object.hasOwn(library.words, word) ? library.words[word]! : [];
    const rarity = Math.log(1 + (library.ideas.length * 2) / (uses.length + 1));
    for (let i = 0; i < uses.length; i += 2) {
      const weight = uses[i + 1]!;
      const score = scores.get(uses[i]!) ?? { sum: 0, hits: 0 };
      score.sum += (rarity * weight) / (weight + 3);
      score.hits += 1;
      scores.set(uses[i]!, score);
    }
  }
  const found: Found[] = [];
  for (const [i, { sum, hits }] of scores) {
    const idea = library.ideas[i]!;
    const itsBook = library.books[idea.book]!;
    if (room && itsBook.room !== room) continue;
    if (books && !books.has(idea.book)) continue;
    // An idea that covers more of the question beats one that repeats a single word of it
    found.push({ idea, book: itsBook, score: sum * (0.5 + hits / words.length / 2) });
  }
  return found.sort((a, b) => b.score - a.score || a.idea.id.localeCompare(b.idea.id));
}

/** The best results, with no book taking more than its share. */
export function varied(found: Found[], limit: number, perBook: number): Found[] {
  const taken = new Map<string, number>();
  return found
    .filter(({ book }) => {
      const n = (taken.get(book.id) ?? 0) + 1;
      taken.set(book.id, n);
      return n <= perBook;
    })
    .slice(0, limit);
}

/** Ideas on one theme: a different author each time, and different rooms where the ideas are good enough. */
export function shortlist(library: Library, theme: string, limit: number, room?: string, more: MoreWords = {}): Found[] {
  const left = search(library, theme, { room }, more);
  const chosen: Found[] = [];
  while (chosen.length < limit) {
    const authors = new Set(chosen.map((stop) => plain(stop.book.author)));
    const inRoom = Map.groupBy(chosen, (stop) => stop.book.room);
    let best: Found | undefined;
    let bestScore = 0;
    for (const stop of left) {
      const score = stop.score * 0.85 ** (inRoom.get(stop.book.room)?.length ?? 0);
      if (score > bestScore && !authors.has(plain(stop.book.author))) [best, bestScore] = [stop, score];
    }
    if (!best) break;
    chosen.push(best);
  }
  return chosen;
}
