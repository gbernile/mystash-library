// Reads the news feeds and pairs their stories with ideas by meaning. Run: npm run build -- [output] [earlier list]
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { loadModel } from './embed.ts';
import { FEEDS, parseFeed, type FeedStory } from './feeds.ts';
import { cardTexts, closeness, isWelcome, publish, storyTexts, type IdeaCard, type Published } from './pair.ts';

const [output = 'window.json', earlierFile = output] = process.argv.slice(2);
const root = fileURLToPath(new URL('../../', import.meta.url));
const model = process.env.MODEL_DIR ?? fileURLToPath(new URL('model/onnx/', import.meta.url));

const read = <T>(file: string) => JSON.parse(readFileSync(file, 'utf8')) as T;
const { books, neverMatch = [] } = read<{ books: { id: string }[]; neverMatch?: string[] }>(`${root}catalog.json`);
const shown = new Set(books.map((b) => `${b.id}.json`));
const cards = readdirSync(`${root}decks`)
  .filter((file) => shown.has(file))
  .flatMap((file) => read<IdeaCard[]>(`${root}decks/${file}`))
  .filter((card) => card.echoEnabled === true);

const answers = await Promise.allSettled(
  FEEDS.map(async ({ url, source }) => {
    // Some sites turn away programs that don't say what they are
    const response = await fetch(url, { headers: { 'user-agent': 'MuseumFeedReader/1.0' }, signal: AbortSignal.timeout(30_000) });
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    return parseFeed(await response.text(), source);
  }),
);
for (const answer of answers) if (answer.status === 'rejected') console.warn('Feed skipped:', answer.reason);
if (answers.filter((a) => a.status === 'fulfilled').length < FEEDS.length / 2) throw new Error('Most feeds failed; keeping the earlier list');

const all = new Map(answers.flatMap((a) => (a.status === 'fulfilled' ? a.value : [])).map((s) => [s.id, s]));
// The same headline can appear at two addresses
const stories: FeedStory[] = [...new Map([...all.values()].map((s) => [s.title, s])).values()].filter((s) => isWelcome(s, neverMatch));

const embed = await loadModel(model);
const views = async <T>(items: T[], texts: (item: T) => readonly [string, string]) => {
  const vectors = await embed(items.flatMap(texts));
  return items.map((_, i) => vectors.slice(i * 2, i * 2 + 2));
};
const scores = closeness(await views(cards, cardTexts), await views(stories, storyTexts));
const earlier = existsSync(earlierFile) ? read<Published>(earlierFile) : null;
const list = publish(cards, stories, scores, earlier, neverMatch);
writeFileSync(output, JSON.stringify(list));
console.log(`${stories.length} of ${all.size} stories used; ${Object.keys(list.matches).length} of ${cards.length} ideas have a story (${list.stories.length} different ones)`);
