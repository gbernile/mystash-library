import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { DEFAULT_FEATURES, type Features } from '../config';
import { withPictures, type VisitorIdea, type VisitorStory } from './contributions';
import { bookIdOf, bundledShelf, latestShelf, loadDeck, savedShelf, toBooks } from './library';
import type { Debate } from './talks';
import type { Book, Card, Catalog } from './types';

type Library = {
  books: Book[];
  byId: Map<string, Book>;
  rooms: Map<string, Book[]>;
  /** The recorded debates, each with those of its ideas that hang here. */
  debates: Debate[];
  /** Classic ideas brought by visitors that the museum chose, the newest first. */
  visitorIdeas: VisitorIdea[];
  /** News stories by visitors that the museum checked and chose. */
  visitorStories: VisitorStory[];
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

  const debates = useMemo(
    () => shelf.debates.map((debate) => ({ ...debate, ideas: debate.ideas.filter((id) => byId.has(bookIdOf(id))) })).filter((debate) => debate.ideas.length),
    [shelf, byId],
  );

  const getDeck = useCallback(
    (bookId: string) => {
      const book = byId.get(bookId);
      if (!book) return Promise.resolve([]);
      const key = `${bookId}@${book.deckVersion}`;
      const known = decks.current.get(key);
      if (known) return known;
      const loading = loadDeck(book).then(({ cards, complete }) => {
        // Try again next time if the newest cards couldn't be fetched.
        if (!complete) decks.current.delete(key);
        return cards;
      });
      decks.current.set(key, loading);
      return loading;
    },
    [byId],
  );

  const visitorIdeas = useMemo(() => withPictures(shelf.visitorIdeas, shelf.art), [shelf]);

  const value = useMemo(
    () => ({ books, byId, rooms, debates, visitorIdeas, visitorStories: shelf.visitorStories, features: readFeatures(shelf.catalog), catalog: shelf.catalog, getDeck }),
    [books, byId, rooms, debates, visitorIdeas, shelf, getDeck],
  );
  return <LibraryContext value={value}>{children}</LibraryContext>;
}

export function useLibrary() {
  const library = use(LibraryContext);
  if (!library) throw new Error('useLibrary needs a LibraryProvider');
  return library;
}
