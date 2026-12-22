import { isSensitive } from '../../app/src/matcher/match.ts';
import { MAX_AGE, type FeedStory } from './feeds.ts';

/**
 * Two steps decide a match. `closeness` finds pairs that may fit, and the judge reads each of them and says
 * how likely it is that they belong together. The limits come from reading pairs from ten weeks of stories; see README.md.
 */
const WORTH_JUDGING = 0.3;
const JUDGED_PER_CARD = 3;
/** The judge is strict: many pairs it calls unlikely are fine, but hardly any below this. */
export const FITS = 0.1;
/** A story is left out when the judge is at least this sure it is about party politics or suffering. */
export const LEAVE_OUT = 0.35;
const PER_CARD = 3;
/** Ideas one story can stand beside, so that readers don't keep meeting the same one. */
const PER_STORY = 5;

export type Published = {
  schemaVersion: 1;
  updatedAt: string;
  stories: { id: string; title: string; source: string; url: string; date: string }[];
  /** Story ids by card id, best first. */
  matches: Record<string, string[]>;
  /** How surely each of `matches` fits, from 0 to 1, in the same order. The app ignores them. */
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

/** The new list: today's pairs, plus earlier ones whose story is still recent. */
export function publish(
  cards: IdeaCard[],
  stories: FeedStory[],
  /** The pairs the judge let through, and how surely each fits. */
  accepted: { card: number; story: number; score: number }[],
  earlier: Published | null,
  never: string[] = [],
  now = Date.now(),
): Published {
  const known = new Map<string, Published['stories'][number]>();
  for (const story of earlier?.stories ?? []) if (now - Date.parse(story.date) <= MAX_AGE && isWelcome(story, never)) known.set(story.id, story);
  const current = new Set(stories.map((s) => s.id));
  for (const { id, title, source, url, date } of stories) known.set(id, { id, title, source, url, date });

  const pairs = accepted.map(({ card, story, score }) => ({ card: cards[card]!, id: stories[story]!.id, score }));
  // Today's list decides on stories still in the feeds; pairs with stories that have left them stay
  for (const card of cards)
    earlier?.matches[card.id]?.forEach((id, i) => {
      if (known.has(id) && !current.has(id)) pairs.push({ card, id, score: earlier.scores[card.id]?.[i] ?? 0 });
    });

  const matches: Published['matches'] = {};
  const kept: Published['scores'] = {};
  const used = new Map<string, number>();
  // The surest pairs choose first
  for (const { card, id, score } of pairs.sort((a, b) => b.score - a.score)) {
    const times = used.get(id) ?? 0;
    if (card.echoEnabled !== true || times === PER_STORY || matches[card.id]?.length === PER_CARD) continue;
    used.set(id, times + 1);
    (matches[card.id] ??= []).push(id);
    (kept[card.id] ??= []).push(Math.round(score * 1000) / 1000);
  }
  return { schemaVersion: 1, updatedAt: new Date(now).toISOString(), stories: [...known.values()].filter(({ id }) => used.has(id)), matches, scores: kept };
}
