import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { useLibrary } from '../content/LibraryProvider';
import type { Card } from '../content/types';
import { findStory } from '../matcher/match';
import { useProgress } from '../progress/ProgressProvider';
import { sampleStories } from './sampleStories';
import type { Story } from './types';

/** `off` means the window isn't part of this card at all; `dark` means nothing in the news fits it. */
export type WindowView = { state: 'off' } | { state: 'dark' } | { state: 'open'; story: Story };

type Stories = { ready: boolean; windowFor: (card: Card) => WindowView };
const StoriesContext = createContext<Stories | null>(null);

export function StoriesProvider({ children }: { children: ReactNode }) {
  const { features } = useLibrary();
  const { settings } = useProgress();
  const [stories, setStories] = useState<Story[] | null>(null);

  useEffect(() => {
    sampleStories.load().then(setStories, () => setStories([]));
  }, []);

  const on = features.window && settings.window;
  const windowFor = useCallback(
    (card: Card): WindowView => {
      if (!on || card.echoEnabled !== true) return { state: 'off' };
      const story = findStory(card, stories ?? []);
      return story ? { state: 'open', story } : { state: 'dark' };
    },
    [on, stories],
  );
  const value = useMemo(() => ({ ready: stories !== null, windowFor }), [stories, windowFor]);
  return <StoriesContext value={value}>{children}</StoriesContext>;
}

export function useStories() {
  const stories = use(StoriesContext);
  if (!stories) throw new Error('useStories needs a StoriesProvider');
  return stories;
}
