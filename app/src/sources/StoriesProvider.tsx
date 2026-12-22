import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useLibrary } from '../content/LibraryProvider';
import type { Card } from '../content/types';
import { findStories, isSensitive } from '../matcher/match';
import { useProgress } from '../progress/ProgressProvider';
import { FEEDS } from './feeds';
import { loadStories } from './live';
import type { Story } from './types';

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
const StoriesContext = createContext<Stories | null>(null);

export function StoriesProvider({ children }: { children: ReactNode }) {
  const { features, catalog } = useLibrary();
  const { settings } = useProgress();
  const [stories, setStories] = useState<Story[] | null>(null);
  const [visit, setVisit] = useState(0);
  const loading = useRef<Promise<Story[]>>(Promise.resolve([]));
  const on = features.window && settings.window;

  // Another look at the news each time the reader comes back
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => state === 'active' && setVisit((n) => n + 1));
    return () => listener.remove();
  }, []);

  // As text, so that a refreshed catalogue with the same lists changes nothing
  const lists = JSON.stringify([catalog.feeds?.filter((f) => String(f?.url).startsWith('https://') && f.source) ?? [], catalog.neverMatch ?? []]);
  useEffect(() => {
    // With the window off, no news site is ever contacted
    if (!on) return;
    let current = true;
    const [feeds, never] = JSON.parse(lists) as [typeof FEEDS, string[]];
    loading.current = loadStories(feeds.length ? feeds : FEEDS).then(
      (all) => all.filter((story) => !isSensitive(story, never)),
      () => [],
    );
    loading.current.then((found) => current && setStories(found));
    return () => {
      current = false;
    };
  }, [on, lists, visit]);

  const windowFor = useCallback(
    (card: Card): WindowView => {
      if (!on || card.echoEnabled !== true) return { state: 'off' };
      const [first, ...rest] = findStories(card, stories ?? []);
      return first ? { state: 'open', stories: [first, ...rest] } : { state: 'dark' };
    },
    [on, stories],
  );
  const whenReady = useCallback(async () => {
    if (!on) return () => false;
    const found = await Promise.race([loading.current, new Promise<Story[]>((done) => setTimeout(done, PATIENCE, []))]);
    return (card: Card) => findStories(card, found, 1).length > 0;
  }, [on]);

  const value = useMemo(() => ({ ready: stories !== null, windowFor, whenReady }), [stories, windowFor, whenReady]);
  return <StoriesContext value={value}>{children}</StoriesContext>;
}

export function useStories() {
  const stories = use(StoriesContext);
  if (!stories) throw new Error('useStories needs a StoriesProvider');
  return stories;
}
