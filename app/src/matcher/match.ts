import type { Card } from '../content/types';
import type { News, Story } from '../sources/types';

/** Stories about these are never paired with an idea. Matched as word beginnings. */
const NEVER = [
  'kill', 'dead', 'death', 'die', 'dies', 'died', 'dying', 'murder', 'shooting', 'shot', 'stabb', 'attack', 'terror',
  'bomb', 'missile', 'airstrike', 'war', 'wars', 'massacre', 'genocide', 'hostage', 'casualt', 'victim', 'injur', 'wound',
  'crash', 'collision', 'earthquake', 'hurricane', 'tsunami', 'wildfire', 'flood', 'famine', 'epidemic', 'outbreak',
  'suicide', 'self-harm', 'overdose', 'rape', 'sexual', 'assault', 'abuse', 'traffick', 'kidnap', 'funeral', 'cancer',
  'explosion', 'evacuat', 'tragedy', 'tragic', 'mourn', 'grief', 'drown', 'execut', 'mudslide', 'landslide', 'ebola',
  // Conflict and party politics: an old idea under one of these reads as taking a side
  'pentagon', 'military', 'army', 'troops', 'soldier', 'weapon', 'gun', 'guns', 'refugee', 'deport', 'racis', 'racial', 'convict',
  'violen', 'cruel', 'protest', 'jail', 'prison', 'arrest', 'misconduct', 'scandal', 'disaster', 'avalanch', 'carcass', 'skeleton', 'hurt', 'griev', 'crime', 'crimin', 'forensic', 'hospice', 'palliative',
  'hezbollah', 'hamas', 'gaza', 'israel', 'palestin', 'ukrain', 'migrant', 'immigra', 'colonis', 'coloniz', 'colonial',
  'slave', 'nazi', 'holocaust', 'abortion', 'miscarr', 'bereave', 'addict', 'dementia', 'alzheimer',
  'trump', 'putin', 'netanyahu', 'republican', 'democrats', 'election',
];
/** Short or ambiguous entries must match a whole word ("war", not "warm" or "award"). */
const WHOLE = new Set(['war', 'wars', 'die', 'dies', 'died', 'dead', 'shot', 'rape', 'army', 'gun', 'guns']);
const FALSE_ALARMS = new Set(['executive', 'executives']);

/** Keywords that turn up in any story, in any sense ("means", "ends"). Alone or together they prove nothing. */
const VAGUE = new Set(['mean', 'end', 'work', 'time', 'change', 'value', 'use', 'service', 'order', 'need', 'life', 'place', 'credit', 'support', 'research', 'practice', 'experience']);

const words = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']s\b/g, '')
    .match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) ?? [];

/** Makes "habits" and "habit", "economies" and "economy" the same word. */
export function singular(word: string) {
  if (word.length > 4 && word.endsWith('ies')) return word.slice(0, -3) + 'y';
  if (word.length > 3 && word.endsWith('s') && !/(ss|us|is)$/.test(word)) return word.slice(0, -1);
  return word;
}

const normal = (text: string) => ` ${words(text).map(singular).join(' ')} `;

export function isSensitive(story: { title: string; summary?: string }, alsoNever: string[] = []) {
  return words(`${story.title} ${story.summary ?? ''}`).some(
    (word) => !FALSE_ALARMS.has(word) && [...NEVER, ...alsoNever].some((bad) => (WHOLE.has(bad) ? word === bad : word.startsWith(bad))),
  );
}

/** 2 points for each matching phrase, 1 for each matching word. */
export function score(keywords: string[], text: string) {
  const haystack = normal(text);
  let points = 0;
  for (const keyword of new Set(keywords.map((k) => normal(k)))) {
    if (keyword.trim() && !VAGUE.has(keyword.trim()) && haystack.includes(keyword)) points += keyword.trim().includes(' ') ? 2 : 1;
  }
  return points;
}

/**
 * The stories that share a card's keywords, best first. Used for the sample stories; real news is
 * paired by meaning in tools/window, which finds far more matches and far fewer loose ones.
 * A story needs two points, and has to be about the subject and not only mention it: at least one
 * point comes from its title, or there are three in all.
 */
export function findStories(card: Pick<Card, 'keywords' | 'echoEnabled'>, stories: Story[], limit = 3): Story[] {
  if (card.echoEnabled !== true) return [];
  return stories
    .map((story) => ({ story, points: score(card.keywords, `${story.title} ${story.summary ?? ''}`) }))
    .filter(({ story, points }) => points > 2 || (points === 2 && score(card.keywords, story.title) > 0))
    .sort((a, b) => b.points - a.points)
    .slice(0, limit)
    .map((match) => match.story);
}

/** The stories for a card: the published pairs, or keyword matches among the samples. */
export function storiesFor(card: Pick<Card, 'id' | 'keywords' | 'echoEnabled'>, { stories, matches }: News, limit = 3): Story[] {
  if (!matches) return findStories(card, stories, limit);
  if (card.echoEnabled !== true) return [];
  const ids = Object.hasOwn(matches, card.id) ? matches[card.id]! : [];
  return ids.flatMap((id) => stories.find((story) => story.id === id) ?? []).slice(0, limit);
}
