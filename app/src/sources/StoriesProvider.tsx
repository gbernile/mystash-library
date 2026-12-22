import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useLibrary } from '../content/LibraryProvider';
import type { Card } from '../content/types';
import { isSensitive, storiesFor } from '../matcher/match';
import { useProgress } from '../progress/ProgressProvider';
import { loadNews } from './live';
import type { News, Story } from './types';

/** `off` means the window isn't part of this card at all; `dark` means nothing in the news fits it. */
export type WindowView = { state: 'off' } | { state: 'dark' } | { state: 'open'; stories: [Story, ...Story[]] };

/** How long choosing today's works waits for the news. */
const PATIENCE = 4000;

type Stories = {
  ready: boolean;
  windowFor: (card: Card) => WindowView;
  /** Whether a card has a story, once the news is in or has taken too long. */
  whenReady: () => Promise<(card: Card) => boolean>;
};
const NONE: News = { stories: [], matches: {} };
const StoriesContext = createContext<Stories | null>(null);

export function StoriesProvider({ children }: { children: ReactNode }) {
  const { features, catalog } = useLibrary();
  const { settings } = useProgress();
  const [news, setNews] = useState<News | null>(null);
  const [visit, setVisit] = useState(0);
  const loading = useRef<Promise<News>>(Promise.resolve(NONE));
  const on = features.window && settings.window;

  // Another look at the news each time the reader comes back
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => state === 'active' && setVisit((n) => n + 1));
    return () => listener.remove();
  }, []);

  // As text, so that a refreshed catalogue with the same list changes nothing
  const never = JSON.stringify(catalog.neverMatch ?? []);
  useEffect(() => {
    // With the window off, the news is never fetched
    if (!on) return;
    let current = true;
    loading.current = loadNews().then(
      (all) => ({ ...all, stories: all.stories.filter((story) => !isSensitive(story, JSON.parse(never))) }),
      () => NONE,
    );
    loading.current.then((found) => current && setNews(found));
    return () => {
      current = false;
    };
  }, [on, never, visit]);

  const windowFor = useCallback(
    (card: Card): WindowView => {
      if (!on || card.echoEnabled !== true) return { state: 'off' };
      const [first, ...rest] = storiesFor(card, news ?? NONE);
      return first ? { state: 'open', stories: [first, ...rest] } : { state: 'dark' };
    },
    [on, news],
  );
  const whenReady = useCallback(async () => {
    if (!on) return () => false;
    const found = await Promise.race([loading.current, new Promise<News>((done) => setTimeout(done, PATIENCE, NONE))]);
    return (card: Card) => storiesFor(card, found, 1).length > 0;
  }, [on]);

  const value = useMemo(() => ({ ready: news !== null, windowFor, whenReady }), [news, windowFor, whenReady]);
  return <StoriesContext value={value}>{children}</StoriesContext>;
}

export function useStories() {
  const stories = use(StoriesContext);
  if (!stories) throw new Error('useStories needs a StoriesProvider');
  return stories;
}
