// Reads the news feeds and pairs their stories with ideas by meaning. Run: npm run build -- [folder]
// The folder holds window.json and verdicts.json, both from the last run if there was one.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadModel } from './embed.ts';
import { FEEDS, parseFeed, type FeedStory } from './feeds.ts';
import { loadJudge } from './judge.ts';
import { candidates, cardTexts, closeness, isWelcome, publish, storyTexts, type IdeaCard, type Published } from './pair.ts';

const folder = process.argv[2] ?? '.';
const output = join(folder, 'window.json');
const verdictsFile = join(folder, 'verdicts.json');
/** A first run reads some hundreds of pairs, which takes hours; later ones read only what is new. */
const JUDGING_TIME = 3 * 60 * 60 * 1000;
/** Change this when the model or its instructions change, so that everything is read again. */
const JUDGE = 'gemma-4-26B-A4B/1';
/** A story is left out when the judge is at least this sure it is about party politics or suffering. */
const LEAVE_OUT = 0.35;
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

// What the judge said stays valid while a story is in the feeds, so nothing is read twice
type Verdicts = { judge: string; /** "cardId storyId": how surely they fit. */ fits: Record<string, number>; /** By story id. */ leaveOut: Record<string, number> };
const saved = existsSync(verdictsFile) ? read<Verdicts>(verdictsFile) : null;
const known: Verdicts = saved?.judge === JUDGE ? saved : { judge: JUDGE, fits: {}, leaveOut: {} };
const inFeeds = new Set(stories.map((s) => s.id));
const stillUseful = (list: Record<string, number>, story: (key: string) => string) => Object.fromEntries(Object.entries(list).filter(([key]) => inFeeds.has(story(key))));
const fits = stillUseful(known.fits, (key) => key.slice(key.indexOf(' ') + 1));
const leaveOut = stillUseful(known.leaveOut, (id) => id);

// The judge is an 11 GB download, so it is fetched only when there is something new to read
let loading: ReturnType<typeof loadJudge> | undefined;
const judge = () => {
  const file = join(models, 'judge.gguf');
  if (!loading && !existsSync(file)) execFileSync(fileURLToPath(new URL('get-model.sh', import.meta.url)), ['judge'], { stdio: 'inherit' });
  return (loading ??= loadJudge(file));
};
const stop = Date.now() + JUDGING_TIME;
/** The answer in `list`, or a new one while there is time. */
const ask = async (list: Record<string, number>, key: string, question: () => Promise<number>) => {
  if (list[key] === undefined && Date.now() < stop) list[key] = Math.round((await question()) * 100) / 100;
  return list[key];
};

const pairs = candidates(close);
const accepted: typeof pairs = [];
let unread = 0;
for (const pair of pairs) {
  const [idea, news] = [cards[pair.card]!, stories[pair.story]!];
  const fit = await ask(fits, `${idea.id} ${news.id}`, async () => (await judge()).fits(idea, news));
  // Only a story that would be shown is worth the second question
  const out = fit !== undefined && fit > 0.5 ? await ask(leaveOut, news.id, async () => (await judge()).leaveOut(news)) : undefined;
  if (fit === undefined || (fit > 0.5 && out === undefined)) unread++;
  else if (fit > 0.5 && out! < LEAVE_OUT) accepted.push(pair);
}
writeFileSync(verdictsFile, JSON.stringify({ judge: JUDGE, fits, leaveOut } satisfies Verdicts));
console.log(`${pairs.length} pairs worth reading, ${unread} left for the next run, ${accepted.length} accepted`);

// Pairs an earlier judge let through are not kept
const earlier = known === saved && existsSync(output) ? read<Published>(output) : null;
const list = publish(cards, stories, accepted, earlier, neverMatch);
writeFileSync(output, JSON.stringify(list));
console.log(`${stories.length} of ${all.size} stories used; ${Object.keys(list.matches).length} of ${cards.length} ideas have a story (${list.stories.length} different ones)`);
process.exit();
