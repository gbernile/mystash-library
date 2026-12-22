// Reads the news feeds and pairs their stories with ideas by meaning. Run: npm run build -- [folder]
// The folder holds window.json and verdicts.json, both from the last run if there was one.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadModel } from './embed.ts';
import { FEEDS, parseFeed, type FeedStory } from './feeds.ts';
import { loadJudge } from './judge.ts';
import { candidates, cardTexts, closeness, finalScore, isWelcome, publish, storyTexts, type IdeaCard, type Published } from './pair.ts';

const folder = process.argv[2] ?? '.';
const output = join(folder, 'window.json');
const verdictsFile = join(folder, 'verdicts.json');
/** A first run reads some hundreds of pairs; later ones only what is new. */
const JUDGING_TIME = 60 * 60 * 1000;
const root = fileURLToPath(new URL('../../', import.meta.url));
const models = process.env.MODEL_DIR ?? fileURLToPath(new URL('model/', import.meta.url));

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

const embed = await loadModel(join(models, 'onnx'));
const views = async <T>(items: T[], texts: (item: T) => readonly [string, string]) => {
  const vectors = await embed(items.flatMap(texts));
  return items.map((_, i) => vectors.slice(i * 2, i * 2 + 2));
};
const close = closeness(await views(cards, cardTexts), await views(stories, storyTexts));

// What the judge said stays valid while a story is in the feeds, so no pair is read twice
const known = existsSync(verdictsFile) ? read<Record<string, number>>(verdictsFile) : {};
const verdicts: Record<string, number> = {};
const scores = close.map((row) => new Float32Array(row.length));
const judge = await loadJudge(join(models, 'judge.gguf'));
const stop = Date.now() + JUDGING_TIME;
const pairs = candidates(close);
let skipped = 0;
for (const { card, story, closeness } of pairs) {
  const [idea, news] = [cards[card]!, stories[story]!];
  const key = `${idea.id} ${news.id}`;
  let verdict: number | undefined = known[key];
  if (verdict === undefined && Date.now() < stop) verdict = await judge({ ...idea, ...news });
  if (verdict === undefined) skipped++;
  else verdicts[key] = Math.round(verdict * 100) / 100;
  scores[card]![story] = finalScore(closeness, verdict);
}
writeFileSync(verdictsFile, JSON.stringify(verdicts));
console.log(`${pairs.length} pairs worth reading, ${pairs.length - skipped} judged`);

const earlier = existsSync(output) ? read<Published>(output) : null;
const list = publish(cards, stories, scores, earlier, neverMatch);
writeFileSync(output, JSON.stringify(list));
console.log(`${stories.length} of ${all.size} stories used; ${Object.keys(list.matches).length} of ${cards.length} ideas have a story (${list.stories.length} different ones)`);
process.exit();
