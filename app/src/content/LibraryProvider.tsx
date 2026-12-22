import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { DEFAULT_FEATURES, type Features } from '../config';
import { bundledShelf, latestShelf, loadDeck, savedShelf, toBooks } from './library';
import type { Book, Card, Catalog } from './types';

type Library = {
  books: Book[];
  byId: Map<string, Book>;
  rooms: Map<string, Book[]>;
  features: Features;
  catalog: Catalog;
  getDeck: (bookId: string) => Promise<Card[]>;
};

const LibraryContext = createContext<Library | null>(null);

function readFeatures(catalog: Catalog): Features {
  const features = { ...DEFAULT_FEATURES };
  for (const key of Object.keys(features) as (keyof Features)[]) {
    const value = catalog.features?.[key];
    if (typeof value === 'boolean') features[key] = value;
  }
  return features;
}

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [shelf, setShelf] = useState(bundledShelf);
  const decks = useRef(new Map<string, Promise<Card[]>>());

  useEffect(() => {
    let current = true;
    (async () => {
      const saved = await savedShelf();
      if (current && saved) setShelf(saved);
      const latest = await latestShelf().catch(() => null);
      if (current && latest) setShelf(latest);
    })();
    return () => {
      current = false;
    };
  }, []);

  const books = useMemo(() => toBooks(shelf), [shelf]);
  const byId = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);
  const rooms = useMemo(() => {
    const map = new Map<string, Book[]>();
    for (const book of books) map.set(book.category, [...(map.get(book.category) ?? []), book]);
    return map;
  }, [books]);

  const version = shelf.catalog.updatedAt;
  const getDeck = useCallback(
    (bookId: string) => {
      const book = byId.get(bookId);
      if (!book) return Promise.resolve([]);
      const key = `${bookId}@${version}`;
      const known = decks.current.get(key);
      if (known) return known;
      const loading = loadDeck(book, version).then(({ cards, complete }) => {
        // Try again next time if we only had the bundled cards.
        if (!complete) decks.current.delete(key);
        return cards;
      });
      decks.current.set(key, loading);
      return loading;
    },
    [byId, version],
  );

  const value = useMemo(
    () => ({ books, byId, rooms, features: readFeatures(shelf.catalog), catalog: shelf.catalog, getDeck }),
    [books, byId, rooms, shelf, getDeck],
  );
  return <LibraryContext value={value}>{children}</LibraryContext>;
}

export function useLibrary() {
  const library = use(LibraryContext);
  if (!library) throw new Error('useLibrary needs a LibraryProvider');
  return library;
}
