import { createContext, Fragment, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { DEFAULT_FEATURES, type Features } from '../config';
import { setLanguage, type Language } from '../i18n';
import { addressLanguage, deviceLanguage, keepInAddress, markPage } from '../i18n/device';
import { chooseLanguage, languageIn, LANGUAGES, offeredIn } from '../i18n/languages';
import { useProgress } from '../progress/ProgressProvider';
import { withPictures, type VisitorIdea, type VisitorStory } from './contributions';
import { bookIdOf, bundledShelf, latestOverlay, latestShelf, loadDeck, savedOverlay, savedShelf, toBooks, type Overlay } from './library';
import type { Debate } from './talks';
import { translateHall } from './translated';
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
  /** The ideas of a book, in the visitor's language where they are translated. */
  getDeck: (bookId: string) => Promise<Card[]>;
  language: Language;
  /** The languages this visitor can choose from. */
  languages: Language[];
  chooseLanguage: (language: Language) => void;
};

/** How long the museum waits for the names of the translated books before it opens without them. */
const PATIENCE = 6000;

const LibraryContext = createContext<Library | null>(null);

function readFeatures(catalog: Catalog): Features {
  const features = { ...DEFAULT_FEATURES };
  for (const key of Object.keys(features) as (keyof Features)[]) {
    const value = catalog.features?.[key];
    if (typeof value === 'boolean') features[key] = value;
  }
  return features;
}

/** The visitor's language: the one in the address, the one they chose, or their device's, among those the catalogue offers. */
function useChosenLanguage(catalog: Catalog) {
  const { settings, setLanguage: remember } = useProgress();
  const [address, setAddress] = useState(addressLanguage);
  // Someone who came by a preview address can go back to that language
  const [preview] = useState(() => languageIn(address));
  const offered = offeredIn(catalog);
  const language = chooseLanguage({ offered, address, chosen: settings.language, device: deviceLanguage() });
  const languages = LANGUAGES.filter((one) => offered.includes(one) || one === preview);
  const choose = useCallback(
    (next: Language) => {
      remember(next);
      keepInAddress(next);
      setAddress((now) => now && next);
    },
    [remember],
  );
  return { language, languages: languages.join(' '), choose };
}

/** What the museum has in that language. Null while it is being fetched, and nothing at all for English. */
function useOverlay(language: Language) {
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  useEffect(() => {
    if (language === 'en') return;
    let current = true;
    const show = (next: Overlay) => current && setOverlay(next);
    const nothing: Overlay = { language, names: new Map(), hall: null };
    const orNothing = () => current && setOverlay((now) => (now?.language === language ? now : nothing));
    const timer = setTimeout(orNothing, PATIENCE);
    (async () => {
      const saved = await savedOverlay(language);
      if (saved) show(saved);
      show(await latestOverlay(language));
    })()
      .catch(orNothing)
      .finally(() => clearTimeout(timer));
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [language]);
  return overlay?.language === language ? overlay : null;
}

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [english, setShelf] = useState(bundledShelf);
  const { language, languages, choose } = useChosenLanguage(english.catalog);
  const overlay = useOverlay(language);
  const shelf = useMemo(() => (overlay ? translateHall(english, overlay.hall) : english), [english, overlay]);
  // Before anything below is drawn, so that all of it speaks the same language
  setLanguage(language);
  useEffect(() => markPage(language), [language]);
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

  const books = useMemo(() => toBooks(shelf, overlay?.names), [shelf, overlay]);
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
      const key = `${book.english ? language : 'en'}/${bookId}@${book.deckVersion}`;
      const known = decks.current.get(key);
      if (known) return known;
      const loading = loadDeck(book, language).then(({ cards, complete }) => {
        // Try again next time if the newest cards couldn't be fetched.
        if (!complete) decks.current.delete(key);
        return cards;
      });
      decks.current.set(key, loading);
      return loading;
    },
    [byId, language],
  );

  const visitorIdeas = useMemo(() => withPictures(shelf.visitorIdeas, shelf.art), [shelf]);

  const value = useMemo(
    () => ({ books, byId, rooms, debates, visitorIdeas, visitorStories: shelf.visitorStories, features: readFeatures(shelf.catalog), catalog: shelf.catalog, getDeck, language, languages: languages.split(' ') as Language[], chooseLanguage: choose }),
    [books, byId, rooms, debates, visitorIdeas, shelf, getDeck, language, languages, choose],
  );
  // Another language draws everything again. What the visitor has read and kept is above this, in ProgressProvider.
  return <LibraryContext value={value}>{(language === 'en' || overlay) && <Fragment key={language}>{children}</Fragment>}</LibraryContext>;
}

export function useLibrary() {
  const library = use(LibraryContext);
  if (!library) throw new Error('useLibrary needs a LibraryProvider');
  return library;
}
