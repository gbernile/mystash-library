import { WINDOW_URL } from '../config';
import { parseNews } from './news';
import { sampleStories } from './sampleStories';
import type { News } from './types';

/** Real news where the page may fetch it. A preview that blocks other sites shows invented stories, marked as samples. */
export async function loadNews(): Promise<News> {
  const news = await fetch(WINDOW_URL, { signal: AbortSignal.timeout(3000) })
    .then(async (response) => (response.ok ? parseNews(await response.text()) : null))
    .catch(() => null);
  return news ?? { stories: sampleStories };
}
