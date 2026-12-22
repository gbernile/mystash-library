import AsyncStorage from '@react-native-async-storage/async-storage';

import { WINDOW_URL } from '../config';
import { parseNews } from './news';
import type { News } from './types';

const KEY = 'mystash.window.v1';
/** The list changes four times a day. */
const FRESH = 3 * 60 * 60 * 1000;
const TIMEOUT = 15_000;

/** Today's stories and the ideas they fit, matched beforehand by tools/window. */
export async function loadNews(): Promise<News> {
  const kept = await AsyncStorage.getItem(KEY)
    .then((text) => (text ? (JSON.parse(text) as { at: number; text: string }) : null))
    .catch(() => null);
  const saved = kept && parseNews(kept.text);
  if (saved && Date.now() - kept.at < FRESH) return saved;

  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT);
  try {
    const response = await fetch(WINDOW_URL, { signal: stop.signal, cache: 'no-cache' });
    const text = response.ok ? await response.text() : '';
    const news = parseNews(text);
    if (news) {
      AsyncStorage.setItem(KEY, JSON.stringify({ at: Date.now(), text })).catch(() => {});
      return news;
    }
  } catch {
    // Offline: the last list, or a closed curtain
  } finally {
    clearTimeout(timer);
  }
  return saved ?? { stories: [], matches: {} };
}
