import { LIBRARY_BASE } from '../config';
import bundledArt from './bundled/art.json';
import bundledCatalog from './bundled/catalog.json';
import bundledContributions from './bundled/contributions.json';
import bundledTalks from './bundled/talks.json';
import { contributionsIn, type VisitorIdea, type VisitorStory } from './contributions';
import { builtInDeck, builtInPainting } from './builtIn';
import { readCached, writeCached } from './deviceCache';
import { isVersion } from './isVersion';
import { inSections } from './sections';
import { debatesIn, talksIn, type Debate, type Talk } from './talks';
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

export function toBooks({ catalog, art, talks }: Shelf): Book[] {
  return inSections(catalog).map((book) => ({
    ...book,
    shortTitle: (book.title.split(/[:;(]/)[0] ?? book.title).trim(),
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
export async function loadDeck(book: Book): Promise<{ cards: Card[]; complete: boolean }> {
  const { cards, complete } = await findDeck(book);
  return { cards: cards.map(typeset), complete };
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
