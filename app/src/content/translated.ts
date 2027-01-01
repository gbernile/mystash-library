import { isLanguage, spaced, type Language } from '../i18n/languages.ts';
import type { Debate, Talk } from './talks';
import type { Book, Card } from './types';

/** One idea in another language, from decks/<language>/<book>.json. Everything it leaves out stays English. */
type Words = {
  headline: string;
  insight: string;
  takeaway: string;
  /** The museum's translation of the passage. Missing when the book was written in this language and the author's own words are still to come. */
  sourceQuote: string;
  sourceCitation: string;
  /** The author's own words and where they stand, when the book was written in this language. */
  ownQuote: string;
  ownCitation: string;
  deepDive: string;
  bridgePrompt: string;
  question: string;
  options: string[];
};
export type Translation = { language: Language; book: string; title: string; author: string; cards: Record<string, Partial<Words>> };

/** Title and author of every translated book, from decks/<language>/index.json. */
export type Names = Map<string, { title: string; author: string }>;

const isText = (x: unknown): x is string => typeof x === 'string' && !!x.trim();
const isRecord = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
function read(text: string | null): unknown {
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

/** Null when the file is damaged or for something else. */
export function translationIn(text: string | null, language: Language, book: string): Translation | null {
  const file = read(text && language === 'fr' ? spaced(text) : text);
  return isRecord(file) && file.language === language && isLanguage(language) && file.book === book && isRecord(file.cards) ? (file as Translation) : null;
}

export function namesIn(file: unknown): Names {
  const books = isRecord(file) && isRecord(file.books) ? file.books : {};
  return new Map(Object.entries(books).filter((entry): entry is [string, { title: string; author: string }] => isRecord(entry[1]) && isText(entry[1].title) && isText(entry[1].author)));
}

/** Lays a translation over the English ideas. An idea it doesn't have, or has only in part, stays wholly English. */
export function translate(cards: Card[], { language, title, author, cards: translated }: Translation): Card[] {
  return cards.map((card) => {
    const words = Object.hasOwn(translated, card.id) ? translated[card.id]! : {};
    const { headline, insight, takeaway, sourceCitation, deepDive, bridgePrompt, sourceQuote, ownQuote, ownCitation, question, options } = words;
    if (!isText(headline) || !isText(insight) || !isText(takeaway) || !isText(deepDive)) return card;
    const { quiz } = card;
    // The right answer is known by its place, so the options only count when all of them are there
    const sameQuiz = quiz && isText(question) && Array.isArray(options) && options.length === quiz.options.length && options.every(isText);
    return {
      ...card,
      language,
      book: title,
      author,
      headline,
      insight,
      takeaway,
      deepDive,
      sourceCitation: isText(sourceCitation) ? sourceCitation : card.sourceCitation,
      bridgePrompt: isText(bridgePrompt) ? bridgePrompt : card.bridgePrompt,
      ...(isText(ownQuote) && isText(ownCitation) ? { sourceQuote: ownQuote, sourceCitation: ownCitation, ownWords: true as const } : isText(sourceQuote) ? { sourceQuote, original: card.sourceQuote } : {}),
      quiz: sameQuiz ? { question, options, answerIndex: quiz.answerIndex } : quiz,
    };
  });
}

/** The hall in another language, from talks/<language>.json. The films themselves stay as they are. */
export function translateHall<T extends { talks: Map<string, Talk>; debates: Debate[] }>(hall: T, file: unknown): T {
  const { talks, debates } = isRecord(file) ? file : {};
  const wordsFor = (list: unknown, ...keys: (string | undefined)[]) => {
    const found = isRecord(list) ? keys.map((key) => (key && Object.hasOwn(list, key) ? list[key] : undefined)).find(isRecord) : undefined;
    return Object.fromEntries(Object.entries(found ?? {}).filter(([name, text]) => ['title', 'why', 'question'].includes(name) && isText(text)));
  };
  return {
    ...hall,
    talks: new Map([...hall.talks].map(([book, talk]) => [book, { ...talk, ...wordsFor(talks, book) }])),
    debates: hall.debates.map((debate) => ({ ...debate, ...wordsFor(debates, debate.id, debate.youtube ?? debate.ted) })),
  };
}

const short = (title: string) => (title.split(/[:;(]/)[0] ?? title).trim();
/** Puts the translated title and author on a book, and keeps the English ones for looking things up. */
export function named<B extends Pick<Book, 'id' | 'title' | 'author'>>(book: B, names?: Names): B & Pick<Book, 'shortTitle' | 'english'> {
  const name = names?.get(book.id);
  return name ? { ...book, ...name, shortTitle: short(name.title), english: { title: book.title, author: book.author } } : { ...book, shortTitle: short(book.title) };
}
