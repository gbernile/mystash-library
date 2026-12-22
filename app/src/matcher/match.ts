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

const words = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']s\b/g, '')
    .match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) ?? [];

export function isSensitive(story: { title: string }, alsoNever: string[] = []) {
  return words(story.title).some(
    (word) => !FALSE_ALARMS.has(word) && [...NEVER, ...alsoNever].some((bad) => (WHOLE.has(bad) ? word === bad : word.startsWith(bad))),
  );
}

/** The stories published for a card, best first. */
export function storiesFor(card: Pick<Card, 'id' | 'echoEnabled'>, { stories, matches }: News, limit = 3): Story[] {
  if (card.echoEnabled !== true) return [];
  const ids = Object.hasOwn(matches, card.id) ? matches[card.id]! : [];
  return ids.flatMap((id) => stories.find((story) => story.id === id) ?? []).slice(0, limit);
}
