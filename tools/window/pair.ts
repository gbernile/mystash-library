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
/** The most of all pairs that one source can supply, so that the window doesn't seem to belong to it. */
const PER_SOURCE = 0.15;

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

/** The pairs worth reading, closest first. An idea's candidates each come from a different source, so that one that publishes a lot doesn't crowd out the others. */
export function candidates(scores: Float32Array[], sources: string[]): Candidate[] {
  return scores
    .flatMap((row, card) => {
      const closest = new Map<string, Candidate>();
      row.forEach((closeness, story) => {
        const source = sources[story]!;
        if (closeness >= WORTH_JUDGING && closeness > (closest.get(source)?.closeness ?? 0)) closest.set(source, { card, story, closeness });
      });
      return [...closest.values()].sort((a, b) => b.closeness - a.closeness).slice(0, JUDGED_PER_CARD);
    })
    .sort((a, b) => b.closeness - a.closeness);
}

/**
 * Leaves out pairs of a source that supplies more than its share: first those of ideas that have another
 * story, then the least sure. `pairs` come surest first, and stay in that order.
 */
export function spread<T extends { card: { id: string } }>(pairs: T[], sourceOf: (pair: T) => string, share = PER_SOURCE): T[] {
  const bySource = Map.groupBy(pairs, sourceOf);
  if (bySource.size < 2) return pairs;
  // With only a few sources, an equal part each is the best there is
  const most = Math.max(share, 1 / bySource.size);
  const kept = new Set(pairs);
  const stories = new Map<string, number>();
  for (const { card } of pairs) stories.set(card.id, (stories.get(card.id) ?? 0) + 1);
  const drop = (pair: T) => {
    kept.delete(pair);
    stories.set(pair.card.id, stories.get(pair.card.id)! - 1);
  };
  for (const own of [...bySource.values()].sort((a, b) => b.length - a.length)) {
    const others = kept.size - own.length;
    let over = own.length - Math.max(1, Math.floor((others * most) / (1 - most) + 1e-9));
    const surestLast = [...own].reverse();
    for (const pair of surestLast) if (over > 0 && stories.get(pair.card.id)! > 1) (drop(pair), over--);
    for (const pair of surestLast) if (over > 0 && kept.has(pair)) (drop(pair), over--);
  }
  return pairs.filter((pair) => kept.has(pair));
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

  const used = new Map<string, number>();
  const perCard = new Map<string, number>();
  // The surest pairs choose first
  const chosen = pairs
    .sort((a, b) => b.score - a.score)
    .filter(({ card, id }) => {
      const [times, stories] = [used.get(id) ?? 0, perCard.get(card.id) ?? 0];
      if (card.echoEnabled !== true || times === PER_STORY || stories === PER_CARD) return false;
      used.set(id, times + 1);
      perCard.set(card.id, stories + 1);
      return true;
    });

  const matches: Published['matches'] = {};
  const kept: Published['scores'] = {};
  for (const { card, id, score } of spread(chosen, (pair) => known.get(pair.id)!.source)) {
    (matches[card.id] ??= []).push(id);
    (kept[card.id] ??= []).push(Math.round(score * 1000) / 1000);
  }
  const shown = new Set(Object.values(matches).flat());
  return { schemaVersion: 1, updatedAt: new Date(now).toISOString(), stories: [...known.values()].filter(({ id }) => shown.has(id)), matches, scores: kept };
}
