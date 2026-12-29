import { LIBRARY_BASE } from '../config';
import { spaced, type Language } from '../i18n/languages';
import bundledArt from './bundled/art.json';
import bundledCatalog from './bundled/catalog.json';
import bundledContributions from './bundled/contributions.json';
import bundledTalks from './bundled/talks.json';
import { contributionsIn, type VisitorIdea, type VisitorStory } from './contributions';
import { builtInDeck, builtInNames, builtInPainting } from './builtIn';
import { readCached, writeCached } from './deviceCache';
import { isVersion } from './isVersion';
import { inSections } from './sections';
import { debatesIn, talksIn, type Debate, type Talk } from './talks';
import { namesIn, named, translate, translationIn, type Names, type Translation } from './translated';
import { typeset } from './typography';
import type { ArtManifest, Book, Card, Catalog } from './types';

export type Shelf = { catalog: Catalog; art: ArtManifest; talks: Map<string, Talk>; debates: Debate[]; visitorIdeas: VisitorIdea[]; visitorStories: VisitorStory[] };

export const bundledShelf: Shelf = {
  catalog: bundledCatalog as Catalog,
  art: bundledArt as unknown as ArtManifest,
  ...hallIn(bundledTalks),
  ...contributionsIn(bundledContributions),
};

const builtInVersions = new Map(bundledShelf.catalog.books.map((b) => [b.id, b.deckVersion]));

/** Always ask whether there is a newer copy, or an old cached one would replace the bundled catalogue. */
const FRESH: RequestInit = { cache: 'no-cache' };

async function download(url: string, options?: RequestInit): Promise<string> {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`${response.status} for ${url}`);
  return response.text();
}

const isCatalog = (x: Catalog) => Array.isArray(x?.books) && x.books.every((b) => b.id && b.deckUrl && b.category);

function hallIn(file: unknown) {
  return { talks: talksIn(file), debates: debatesIn(file) };
}

/** The hall can do with the talks the app came with, so a list that is missing or damaged holds nothing else up. */
function parseHall(text: string | null) {
  try {
    const hall = hallIn(text && JSON.parse(text));
    if (hall.talks.size) return hall;
  } catch {
    // Fall through
  }
  return { talks: bundledShelf.talks, debates: bundledShelf.debates };
}

/** Null when the list is missing or damaged. An empty one is fine: ideas can be taken down. */
function parseWall(text: string | null) {
  try {
    return text ? contributionsIn(JSON.parse(text)) : null;
  } catch {
    return null;
  }
}

function parseShelf(catalogText: string | null, artText: string | null, talksText: string | null, wallText: string | null): Shelf | null {
  try {
    if (!catalogText || !artText) return null;
    const catalog = JSON.parse(catalogText) as Catalog;
    const art = JSON.parse(artText) as ArtManifest;
    return isCatalog(catalog) && art.works ? { catalog, art, ...parseHall(talksText), ...(parseWall(wallText) ?? contributionsIn(bundledContributions)) } : null;
  } catch {
    return null;
  }
}

/** The newest copy saved on this device, unless an update of the app brought a newer one. */
export async function savedShelf(): Promise<Shelf | null> {
  const [catalog, art, talks, wall] = await Promise.all(['catalog.json', 'art.json', 'talks.json', 'contributions.json'].map(readCached));
  const shelf = parseShelf(catalog!, art!, talks!, wall!);
  return shelf && shelf.catalog.updatedAt >= bundledShelf.catalog.updatedAt ? shelf : null;
}

export async function latestShelf(): Promise<Shelf | null> {
  const [catalog, art, talks, wall] = await Promise.all([
    download(`${LIBRARY_BASE}/catalog.json`, FRESH),
    download(`${LIBRARY_BASE}/art/art.json`, FRESH),
    download(`${LIBRARY_BASE}/talks.json`, FRESH).catch(() => null),
    download(`${LIBRARY_BASE}/contributions.json`, FRESH).catch(() => null),
  ]);
  const shelf = parseShelf(catalog, art, talks, wall);
  if (shelf) {
    writeCached('catalog.json', catalog);
    writeCached('art.json', art);
    if (talks) writeCached('talks.json', talks);
    if (wall) writeCached('contributions.json', wall);
  }
  return shelf;
}

export function toBooks({ catalog, art, talks }: Shelf, names?: Names): Book[] {
  return inSections(catalog).map((book) => ({
    ...named(book, names),
    art: art.works[book.id],
    talk: talks.get(book.id),
  }));
}

function parseDeck(text: string | null): Card[] | null {
  try {
    const cards = text ? (JSON.parse(text) as Card[]) : null;
    const usable = Array.isArray(cards) ? cards.filter((c) => c?.id && c.headline && c.insight) : [];
    return usable.length ? usable : null;
  } catch {
    return null;
  }
}

/** The deck the app came with, unless the library has a newer one. `complete` is false when that one can't be fetched yet. */
export async function loadDeck(book: Book, language: Language = 'en'): Promise<{ cards: Card[]; complete: boolean }> {
  // Only a book with a translated name has a translation
  const wanted = language !== 'en' && !!book.english;
  const [{ cards, complete }, translation] = await Promise.all([findDeck(book), wanted ? findTranslation(book, language) : null]);
  const english = cards.map(typeset);
  return { cards: translation ? translate(english, translation) : english, complete: complete && (!wanted || !!translation) };
}

/**
 * A book's translation. Translations have no versions of their own, so a phone opens the copy it kept and gets a corrected one
 * for next time. When the English deck changes, the old copy no longer counts.
 */
async function findTranslation(book: Book, language: Language): Promise<Translation | null> {
  const path = `decks/${language}/${book.id}@${book.deckVersion}.json`;
  const fetchIt = async () => {
    const text = await download(`${LIBRARY_BASE}/decks/${language}/${book.id}.json`);
    const translation = translationIn(text, language, book.id);
    if (translation) writeCached(path, text);
    return translation;
  };
  const saved = translationIn(await readCached(path), language, book.id);
  if (!saved) return fetchIt().catch(() => null);
  fetchIt().catch(() => {});
  return saved;
}

/** What the museum has in another language: the names of the translated books, and the words of the lecture hall (talks/<language>.json, if there is one). */
export type Overlay = { language: Language; names: Names; hall: unknown };

const parsed = (text: string | null, language?: Language): unknown => {
  try {
    return text ? JSON.parse(language === 'fr' ? spaced(text) : text) : null;
  } catch {
    return null;
  }
};

/** What this device already knows of a language, or null. */
export async function savedOverlay(language: Language): Promise<Overlay | null> {
  const [index, hall] = await Promise.all([readCached(`decks/${language}/index.json`), readCached(`talks/${language}.json`)]);
  const names = namesIn(parsed(index, language) ?? builtInNames(language));
  return names.size ? { language, names, hall: parsed(hall, language) } : null;
}

export async function latestOverlay(language: Language): Promise<Overlay> {
  const [index, hall] = await Promise.all([
    download(`${LIBRARY_BASE}/decks/${language}/index.json`, FRESH),
    download(`${LIBRARY_BASE}/talks/${language}.json`, FRESH).catch(() => null),
  ]);
  const names = namesIn(parsed(index, language));
  if (names.size) writeCached(`decks/${language}/index.json`, index);
  if (hall && parsed(hall)) writeCached(`talks/${language}.json`, hall);
  return { language, names, hall: parsed(hall, language) };
}

async function findDeck(book: Book): Promise<{ cards: Card[]; complete: boolean }> {
  const builtIn = builtInDeck(book.id);
  if (builtIn && book.deckVersion === builtInVersions.get(book.id)) return { cards: builtIn, complete: true };
  const path = `decks/${book.id}@${book.deckVersion}.json`;
  const saved = parseDeck(await readCached(path));
  if (saved) return { cards: saved, complete: true };
  try {
    const text = await download(`${LIBRARY_BASE}/decks/${book.id}.json`);
    const cards = parseDeck(text);
    if (cards) {
      // The last version will do for now, but it isn't kept as the new one
      const complete = await isVersion(text, book.deckVersion);
      if (complete) writeCached(path, text);
      return { cards, complete };
    }
  } catch {
    // Offline: fall through to what the app shipped with.
  }
  return { cards: builtIn ?? [], complete: false };
}

/** `the-prince-014` belongs to `the-prince`. */
export const bookIdOf = (cardId: string) => cardId.replace(/-\d+$/, '');

const artUrl = (bookId: string, size: 'full' | 'small') => `${LIBRARY_BASE}/art/${bookId}${size === 'small' ? '-s' : ''}.jpg`;

/** Where to load a book's painting from. The small one comes with the phone app, unless the book has since been given another work. */
export function paintingFor(book: Book, size: 'full' | 'small') {
  const sameWork = book.art?.objectId === bundledShelf.art.works[book.id]?.objectId;
  return (size === 'small' && sameWork && builtInPainting(book.id)) || { uri: artUrl(book.id, size) };
}
