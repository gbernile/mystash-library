import AsyncStorage from '@react-native-async-storage/async-storage';

import { parseFeed, type Feed } from './feeds';
import type { Story } from './types';

const KEY = 'mystash.stories.v1';
const FRESH = 12 * 60 * 60 * 1000;
/** Without a connection yesterday's stories will do, but not last week's. */
const USABLE = 3 * 24 * 60 * 60 * 1000;
const RETRY = 60 * 60 * 1000;
const TIMEOUT = 15_000;

type Kept = { at: number; feeds: string; stories: Story[] };

async function fetchFeed({ url, source }: Feed) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT);
  try {
    const response = await fetch(url, { signal: stop.signal });
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    return parseFeed(await response.text(), source);
  } finally {
    clearTimeout(timer);
  }
}

/** Stories from the feeds, fetched by the phone itself at most twice a day. */
export async function loadStories(feeds: Feed[]): Promise<Story[]> {
  const signature = feeds.map((f) => f.url).join(' ');
  const kept = await AsyncStorage.getItem(KEY)
    .then((text) => (text ? (JSON.parse(text) as Kept) : null))
    .catch(() => null);
  const age = kept ? Date.now() - kept.at : Infinity;
  if (kept && age < FRESH && kept.feeds === signature) return kept.stories;

  const answers = await Promise.allSettled(feeds.map(fetchFeed));
  if (answers.every((a) => a.status === 'rejected')) return kept && age < USABLE ? kept.stories : [];
  // The same piece can be in several feeds
  const stories = [...new Map(answers.flatMap((a) => (a.status === 'fulfilled' ? a.value : [])).map((s) => [s.id, s])).values()];
  // With some feeds missing, try again in an hour instead of settling for half the news all day
  const complete = answers.every((a) => a.status === 'fulfilled');
  const at = complete ? Date.now() : Date.now() - FRESH + RETRY;
  AsyncStorage.setItem(KEY, JSON.stringify({ at, feeds: signature, stories } satisfies Kept)).catch(() => {});
  return stories;
}
