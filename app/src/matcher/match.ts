import type { Card } from '../content/types';
import type { Story } from '../sources/types';

/** Stories about these are never paired with an idea. Matched as word beginnings. */
const NEVER = [
  'kill', 'dead', 'death', 'die', 'dies', 'died', 'dying', 'murder', 'shooting', 'shot', 'stabb', 'attack', 'terror',
  'bomb', 'missile', 'airstrike', 'war', 'wars', 'massacre', 'genocide', 'hostage', 'casualt', 'victim', 'injur', 'wound',
  'crash', 'collision', 'earthquake', 'hurricane', 'tsunami', 'wildfire', 'flood', 'famine', 'epidemic', 'outbreak',
  'suicide', 'self-harm', 'overdose', 'rape', 'sexual', 'assault', 'abuse', 'traffick', 'kidnap', 'funeral', 'cancer',
  'explosion', 'evacuat', 'tragedy', 'tragic', 'mourn', 'grief', 'drown', 'execut',
];
/** Short or ambiguous entries must match a whole word ("war", not "warm" or "award"). */
const WHOLE = new Set(['war', 'wars', 'die', 'dies', 'died', 'dead', 'shot', 'rape']);
const FALSE_ALARMS = new Set(['executive', 'executives']);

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

export function isSensitive(story: Story) {
  return words(`${story.title} ${story.summary}`).some(
    (word) => !FALSE_ALARMS.has(word) && NEVER.some((bad) => (WHOLE.has(bad) ? word === bad : word.startsWith(bad))),
  );
}

/** 2 points for each matching phrase, 1 for each matching word. Two points are needed to match. */
export function score(keywords: string[], text: string) {
  const haystack = normal(text);
  let points = 0;
  for (const keyword of new Set(keywords.map((k) => normal(k)))) {
    if (keyword.trim() && haystack.includes(keyword)) points += keyword.trim().includes(' ') ? 2 : 1;
  }
  return points;
}

/** The story that best fits a card, or null. Shared by the window and, later, "match my content". */
export function findStory(card: Pick<Card, 'keywords' | 'echoEnabled'>, stories: Story[]): Story | null {
  if (card.echoEnabled !== true) return null;
  let best: Story | null = null;
  let bestScore = 1;
  for (const story of stories) {
    if (isSensitive(story)) continue;
    const points = score(card.keywords, `${story.title} ${story.summary}`);
    if (points > bestScore) {
      best = story;
      bestScore = points;
    }
  }
  return best;
}
