export type Room = { name: string; sections: string[] };

export type Book = { id: string; title: string; author: string; room: string; section?: string };

/** What a search needs to know about an idea. The rest is in its deck. */
export type Entry = { id: string; headline: string; takeaway: string; book: number; /** Too grave to pair with the news */ noNews?: true };

/** Built from catalog.json and decks/ by scripts/build.mjs. */
export type Library = {
  /** Where the museum is on the web, from catalog.json. Without it, answers carry no links into the museum. */
  webUrl?: string;
  rooms: Room[];
  books: Book[];
  ideas: Entry[];
  /** For each word: idea, weight, idea, weight… The weight says how much the idea is about the word. */
  words: Record<string, number[]>;
};

/** The parts of a card, as decks/ has them, that a reader's AI is given. */
export type Card = {
  id: string;
  headline: string;
  insight: string;
  takeaway: string;
  deepDive: string;
  sourceQuote: string;
  sourceCitation: string;
  sourceUrl?: string;
};
