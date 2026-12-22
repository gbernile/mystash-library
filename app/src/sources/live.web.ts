import { WINDOW_URL } from '../config';
import { parseNews } from './news';
import { NO_NEWS, type News } from './types';

/** Today's stories and the ideas they fit, matched beforehand by tools/window. Without them, every window stays dark. */
export async function loadNews(): Promise<News> {
  const news = await fetch(WINDOW_URL, { signal: AbortSignal.timeout(8000) })
    .then(async (response) => (response.ok ? parseNews(await response.text()) : null))
    .catch(() => null);
  return news ?? NO_NEWS;
}
