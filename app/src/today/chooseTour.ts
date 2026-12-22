import type { Book, Card } from '../content/types';

/** A small repeatable random generator, so everyone sees the same books on the same day. */
function seeded(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

const shuffle = <T,>(items: T[], random: () => number) =>
  items
    .map((item) => ({ item, key: random() }))
    .sort((a, b) => a.key - b.key)
    .map((x) => x.item);

/** Three books for the day, each from a different room. Finished books are skipped while others remain. */
export function chooseBooks(books: Book[], readPerBook: Map<string, number>, day: string, count = 3) {
  const shuffled = shuffle(books, seeded(day));
  const unfinished = shuffled.filter((b) => (readPerBook.get(b.id) ?? 0) < b.cardCount);
  const chosen: Book[] = [];
  for (const book of [...unfinished, ...shuffled]) {
    if (chosen.length === count) break;
    if (!chosen.some((c) => c.category === book.category)) chosen.push(book);
  }
  return chosen;
}

/**
 * More books to try for the day's third work when none of the three has a story in the window.
 * They come from other rooms than the first two.
 */
export function chooseSpares(books: Book[], readPerBook: Map<string, number>, day: string, count = 12) {
  const chosen = chooseBooks(books, readPerBook, day);
  const taken = new Set(chosen.slice(0, 2).map((b) => b.category));
  return shuffle(books, seeded(day))
    .filter((b) => !chosen.includes(b) && !taken.has(b.category) && (readPerBook.get(b.id) ?? 0) < b.cardCount)
    .slice(0, count);
}

/**
 * An unread idea from anywhere in the book, since first cards are often about prefaces.
 * One with a story in the window is preferred.
 */
export function chooseCard(cards: Card[], read: Set<string>, hasStory: (card: Card) => boolean, day: string) {
  const unread = cards.filter((c) => !read.has(c.id));
  const pool = shuffle(unread.length ? unread : cards, seeded(day));
  return pool.find(hasStory) ?? pool[0];
}
