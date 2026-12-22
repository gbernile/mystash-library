import type { Book, Card } from '../content/types';

type Words = Pick<Card, 'insight' | 'takeaway' | 'sourceQuote' | 'deepDive'>;

/** Something the voice says in one go, and its place in the script. */
export type Line = { text: string; at: number };
/** A paragraph of the card. The ones that go deeper are only read when asked for. */
export type Part = { name: string; deeper: boolean; lines: Line[] };

/** The card's paragraphs, line by line. In the script, the headline and the author come before them. */
export function partsOf(card: Words): Part[] {
  let at = 2;
  const part = (name: string, deeper: boolean, text: string) => ({ name, deeper, lines: sentences(text).flatMap(breaths).map((line) => ({ text: line, at: at++ })) });
  return [
    part('insight', false, card.insight),
    part('takeaway', false, card.takeaway),
    part('quote', true, `“${card.sourceQuote}”`),
    ...card.deepDive.split(/\n+/).map((text, i) => part(`deeper-${i}`, true, text)),
  ];
}

/** What the audio guide says for one idea, so it can pause and carry on. The deeper part comes last, so adding it never moves a line. */
export function scriptFor(card: Words & Pick<Card, 'headline'>, book: Pick<Book, 'author' | 'shortTitle'>, deeper: boolean) {
  const headline = /[.!?]$/.test(card.headline) ? card.headline : `${card.headline}.`;
  const parts = partsOf(card).filter((part) => deeper || !part.deeper);
  return [
    headline,
    `${book.author}, ${book.shortTitle}.`,
    ...parts.flatMap(({ name, lines }) => lines.map(({ text }, i) => (name === 'quote' && i === 0 ? `From the book: ${text}` : text))),
  ];
}

/** Which paragraph a line is in, and how far down it. Phones can't tell, but the share of letters before it comes close. */
export function placeOf(card: Words, at: number) {
  const part = partsOf(card).find(({ lines }) => lines.some((line) => line.at === at));
  if (!part) return null;
  const letters = (some: Line[]) => some.reduce((sum, line) => sum + line.text.length + 1, 0);
  return { part: part.name, share: letters(part.lines.filter((line) => line.at < at)) / letters(part.lines) };
}

/** Some browser voices give up after about 15 seconds, so a long sentence is read in pieces, split where one would take a breath. */
function breaths(text: string): string[] {
  if (text.length <= LONGEST) return [text];
  const gaps = [...text.matchAll(/(?<=[;:,—])\s+/g)].map((gap) => gap.index);
  const spaces = gaps.length ? gaps : [...text.matchAll(/\s+/g)].map((gap) => gap.index);
  const middle = text.length / 2;
  const cut = spaces.sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle))[0];
  return cut ? [...breaths(text.slice(0, cut)), ...breaths(text.slice(cut).trimStart())] : [text];
}
const LONGEST = 200;

/** Splits after . ! or ? when a new sentence follows, but not after initials and titles such as "J. S." or "Dr." */
export function sentences(text: string) {
  const parts: string[] = [];
  for (const piece of text.trim().split(/(?<=[.!?]["”’)]?)\s+(?=["“‘(]?[A-Z0-9])/)) {
    const before = parts.at(-1);
    if (before && /(?:^|\s)(?:[A-Z]|Mr|Mrs|Ms|Dr|St|No|vs)\.$/.test(before)) parts[parts.length - 1] = `${before} ${piece}`;
    else if (piece) parts.push(piece);
  }
  return parts;
}

export type Voice = {
  identifier: string;
  name: string;
  language: string;
  quality?: string;
  /** Only in browsers: whether the voice lives on the device. */
  localService?: boolean;
};

/** The most natural English voice on the device, if one stands out. */
export function bestVoice(voices: Voice[]) {
  const rank = (v: Voice) =>
    (/enhanced|premium|natural|neural/i.test(`${v.quality} ${v.name}`) ? 4 : 0) + (/google/i.test(v.name) ? 2 : 0) + (/^en[-_](GB|US)/i.test(v.language) ? 1 : 0);
  const [best] = voices.filter((v) => /^en\b|^en[-_]/i.test(v.language)).sort((a, b) => rank(b) - rank(a));
  return best && rank(best) > 1 ? best : undefined;
}
