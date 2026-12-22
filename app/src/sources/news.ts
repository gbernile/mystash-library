import type { News } from './types';

/** Yesterday's window will do, but not last week's. */
export const USABLE = 3 * 24 * 60 * 60 * 1000;

/** Reads window.json, made by tools/window. Null when it is damaged or too old. */
export function parseNews(text: string, now = Date.now()): News | null {
  try {
    const { updatedAt, stories, matches } = JSON.parse(text);
    if (!(now - Date.parse(updatedAt) < USABLE) || !Array.isArray(stories) || !matches || typeof matches !== 'object') return null;
    const usable = stories.filter((s) => s?.id && s.title && s.source && /^https:\/\//i.test(s.url));
    const lists = Object.entries(matches).filter((entry): entry is [string, string[]] => Array.isArray(entry[1]));
    return { stories: usable, matches: Object.fromEntries(lists) };
  } catch {
    return null;
  }
}
