import { isSensitive } from '../../app/src/matcher/match.ts';
import { MAX_AGE, type FeedStory } from './feeds.ts';

/**
 * Two steps decide a match. `closeness` finds pairs that may fit, and the judge reads those pairs. The final
 * score adds a little for its yes and takes a little away for its no. The limits come from reading pairs
 * from ten weeks of stories; see README.md.
 */
export const CLOSE_ENOUGH = 0.4;
const WORTH_JUDGING = 0.36;
const JUDGED_PER_CARD = 2;
const WEIGHT = 0.01;
/** A pair the judge had no time for counts as a mild no, so it must be closer. */
const NOT_JUDGED = -3;
const PER_CARD = 3;

export type Published = {
  schemaVersion: 1;
  updatedAt: string;
  stories: { id: string; title: string; source: string; url: string; date: string }[];
  /** Story ids by card id, best first. */
  matches: Record<string, string[]>;
  /** The scores behind `matches`, in the same order. The app ignores them. */
  scores: Record<string, number[]>;
};
export type IdeaCard = { id: string; headline: string; insight: string; bridgePrompt: string; keywords: string[]; echoEnabled?: unknown };

/** Two views of each card and each story. A pair's closeness is the average over the four combinations. */
export const cardTexts = (c: IdeaCard) => [`${c.headline}. ${c.insight}`, `${c.headline}. ${c.bridgePrompt} ${c.keywords.join(', ')}`] as const;
export const storyTexts = (s: FeedStory) => [`${s.title}. ${s.summary.slice(0, 400)}`, s.title] as const;

/** Programme pages ("Tech Now") have no subject to match. */
const hasSubject = (story: { title: string }) => story.title.trim().split(/\s+/).length > 3;
export const isWelcome = (story: { title: string; summary?: string }, never: string[] = []) => hasSubject(story) && !isSensitive(story, never);

const dot = (a: Float32Array, b: Float32Array) => {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i]! * b[i]!;
  return sum;
};
const mean = (list: Float32Array | number[]) => {
  let sum = 0;
  for (const x of list) sum += x;
  return sum / (list.length || 1);
};
const both = ([a, b]: Float32Array[]) => a!.map((x, i) => (x + b![i]!) / 2);

/**
 * Closeness of every card (rows) to every story. Some stories and ideas are so general that they are a
 * little close to everything; half of that head start is taken away.
 */
export function closeness(cards: Float32Array[][], stories: Float32Array[][]): Float32Array[] {
  const views = stories.map(both);
  const raw = cards.map(both).map((card) => Float32Array.from(views, (story) => dot(card, story)));
  const perCard = raw.map(mean);
  const perStory = views.map((_, s) => mean(raw.map((row) => row[s]!)));
  const all = mean(perCard);
  return raw.map((row, c) => row.map((x, s) => x - (perCard[c]! - all) / 2 - (perStory[s]! - all) / 2));
}

export type Candidate = { card: number; story: number; closeness: number };

/** The pairs worth reading, closest first. */
export function candidates(scores: Float32Array[]): Candidate[] {
  return scores
    .flatMap((row, card) =>
      [...row]
        .map((closeness, story) => ({ card, story, closeness }))
        .filter((pair) => pair.closeness >= WORTH_JUDGING)
        .sort((a, b) => b.closeness - a.closeness)
        .slice(0, JUDGED_PER_CARD),
    )
    .sort((a, b) => b.closeness - a.closeness);
}

export const finalScore = (closeness: number, verdict = NOT_JUDGED) => closeness + WEIGHT * verdict;

/** The new list: today's pairs, plus earlier ones whose story is still recent. */
export function publish(
  cards: IdeaCard[],
  stories: FeedStory[],
  /** Scores by card (row) and story, 0 for pairs that were not worth judging. */
  scores: Float32Array[],
  earlier: Published | null,
  never: string[] = [],
  now = Date.now(),
): Published {
  const known = new Map<string, Published['stories'][number]>();
  for (const story of earlier?.stories ?? []) if (now - Date.parse(story.date) <= MAX_AGE && isWelcome(story, never)) known.set(story.id, story);
  const current = new Set(stories.map((s) => s.id));
  for (const { id, title, source, url, date } of stories) known.set(id, { id, title, source, url, date });

  const used = new Set<string>();
  const matches: Published['matches'] = {};
  const kept: Published['scores'] = {};
  cards.forEach((card, c) => {
    if (card.echoEnabled !== true) return;
    const fresh = stories.map((story, s) => ({ id: story.id, score: scores[c]![s]! }));
    // A story still in the feeds is judged again; one that has left them keeps its earlier score
    const old = (earlier?.matches[card.id] ?? []).map((id, i) => ({ id, score: earlier!.scores[card.id]?.[i] ?? 0 })).filter(({ id }) => known.has(id) && !current.has(id));
    const best = [...fresh, ...old].filter(({ score }) => score >= CLOSE_ENOUGH).sort((a, b) => b.score - a.score).slice(0, PER_CARD);
    if (!best.length) return;
    best.forEach(({ id }) => used.add(id));
    matches[card.id] = best.map(({ id }) => id);
    kept[card.id] = best.map(({ score }) => Math.round(score * 1000) / 1000);
  });
  return { schemaVersion: 1, updatedAt: new Date(now).toISOString(), stories: [...known.values()].filter(({ id }) => used.has(id)), matches, scores: kept };
}
