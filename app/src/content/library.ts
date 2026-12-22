import { LIBRARY_BASE, LIBRARY_ORIGIN } from '../config';
import bundledArt from './bundled/art.json';
import bundledCatalog from './bundled/catalog.json';
import welcomeCards from './bundled/welcome-cards.json';
import { inSections } from './sections';
import { readCached, writeCached } from './deviceCache';
import type { ArtManifest, Book, Card, Catalog } from './types';

export type Shelf = { catalog: Catalog; art: ArtManifest };

export const bundledShelf: Shelf = {
  catalog: bundledCatalog as Catalog,
  art: bundledArt as unknown as ArtManifest,
};

/** Always ask whether there is a newer copy, or an old cached one would replace the bundled catalogue. */
const FRESH: RequestInit = { cache: 'no-cache' };

async function download(url: string, options?: RequestInit): Promise<string> {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`${response.status} for ${url}`);
  return response.text();
}

const isCatalog = (x: Catalog) => Array.isArray(x?.books) && x.books.every((b) => b.id && b.deckUrl && b.category);

function parseShelf(catalogText: string | null, artText: string | null): Shelf | null {
  try {
    if (!catalogText || !artText) return null;
    const catalog = JSON.parse(catalogText) as Catalog;
    const art = JSON.parse(artText) as ArtManifest;
    return isCatalog(catalog) && art.works ? { catalog, art } : null;
  } catch {
    return null;
  }
}

/** The newest copy saved on this device, if there is one. */
export async function savedShelf(): Promise<Shelf | null> {
  const [catalog, art] = await Promise.all([readCached('catalog.json'), readCached('art.json')]);
  return parseShelf(catalog, art);
}

export async function latestShelf(): Promise<Shelf | null> {
  const [catalog, art] = await Promise.all([
    download(`${LIBRARY_BASE}/catalog.json`, FRESH),
    download(`${LIBRARY_BASE}/art/art.json`, FRESH),
  ]);
  const shelf = parseShelf(catalog, art);
  if (shelf) {
    writeCached('catalog.json', catalog);
    writeCached('art.json', art);
  }
  return shelf;
}

export function toBooks({ catalog, art }: Shelf): Book[] {
  return inSections(catalog).map((book) => ({
    ...book,
    shortTitle: (book.title.split(/[:;(]/)[0] ?? book.title).trim(),
    art: art.works[book.id],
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

/** A finished deck, or the bundled welcome cards when the book can't be fetched yet. */
export async function loadDeck(book: Book, libraryVersion: string): Promise<{ cards: Card[]; complete: boolean }> {
  const path = `decks/${book.id}@${libraryVersion}.json`;
  const saved = parseDeck(await readCached(path));
  if (saved) return { cards: saved, complete: true };
  try {
    const text = await download(book.deckUrl.replace(LIBRARY_ORIGIN, LIBRARY_BASE));
    const cards = parseDeck(text);
    if (cards) {
      writeCached(path, text);
      return { cards, complete: true };
    }
  } catch {
    // Offline: fall through to what the app shipped with.
  }
  return { cards: (welcomeCards as Card[]).filter((c) => bookIdOf(c.id) === book.id), complete: false };
}

/** `the-prince-014` belongs to `the-prince`. */
export const bookIdOf = (cardId: string) => cardId.replace(/-\d+$/, '');

export const artUrl = (bookId: string, size: 'full' | 'small' = 'full') =>
  `${LIBRARY_BASE}/art/${bookId}${size === 'small' ? '-s' : ''}.jpg`;
