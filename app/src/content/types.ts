import type { Language } from '../i18n/languages';
import type { Talk } from './talks';

export type Quiz = { question: string; options: string[]; answerIndex: number };

/** Schema v3 card. Unknown extra fields are allowed and ignored. */
export type Card = {
  id: string;
  book: string;
  author: string;
  category: string;
  headline: string;
  insight: string;
  takeaway: string;
  sourceQuote: string;
  sourceCitation: string;
  sourceUrl?: string;
  deepDive: string;
  keywords: string[];
  bridgePrompt: string;
  /** The window only ever opens when this is exactly `true`. */
  echoEnabled?: unknown;
  quiz?: Quiz;
  /** Set when the words above are a translation (translated.ts). Without it they are English. */
  language?: Language;
  /** The checked English quotation, when `sourceQuote` is the museum's translation of it. */
  original?: string;
  /** Set when `sourceQuote` is the author's own text, in the language of this card. */
  ownWords?: true;
};

export type CatalogBook = {
  id: string;
  title: string;
  author: string;
  category: string;
  /** Part of the room, such as "Lives". Most rooms have none. */
  section?: string;
  cardCount: number;
  deckUrl: string;
  /** Changes whenever the deck does. Set by `npm run snapshot`. */
  deckVersion?: string;
  bookUrl?: string;
  /** The whole text can be read in the app. Set by tools/build_reader.py. */
  fullText?: boolean;
};

export type Catalog = {
  schemaVersion: number;
  updatedAt: string;
  books: CatalogBook[];
  /** The parts of a room, in the order a visitor meets them. */
  sections?: Record<string, string[]>;
  features?: Record<string, unknown>;
  /** Where the museum can be visited on the web, once it is public. Shared questions then link back to their idea. */
  webUrl?: string;
  /** The languages visitors are offered, such as ["en", "it"]. Missing means English only. `?lang=` in the address shows any. */
  languages?: string[];
  /** Extra words that keep a story out of the window, on top of the app's own list. */
  neverMatch?: string[];
};

export type Artwork = {
  title: string;
  artist: string;
  date: string;
  source: string;
  objectId: number;
  /** Width divided by height. */
  ratio: number;
  /** The part to show when the picture is cropped, as percentages from the left and top. */
  focus: [number, number];
};

export type ArtManifest = { schemaVersion: number; works: Record<string, Artwork> };

export type Book = CatalogBook & { shortTitle: string; art?: Artwork; talk?: Talk; /** The names above are translated; these are the English ones. */ english?: { title: string; author: string } };
