import type { Book, Card } from '../content/types';
import { t } from '../i18n/index.ts';
import type { Language } from '../i18n/languages.ts';

type Words = Pick<Card, 'insight' | 'takeaway' | 'sourceQuote' | 'deepDive' | 'language' | 'original' | 'ownWords'>;

/** The language the quotation is in: a translated card can have the museum's translation, the author's own words or the English ones (translated.ts). */
export const quoteLanguage = ({ language = 'en', original, ownWords }: Pick<Words, 'language' | 'original' | 'ownWords'>): Language => (original === undefined && !ownWords ? 'en' : language);
/** The quotation in the quotation marks of its language. */
const quoted = (card: Words) => (quoteLanguage(card) === 'en' ? `“${card.sourceQuote}”` : t('“{quote}”', { quote: card.sourceQuote }));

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
    part('quote', true, quoted(card)),
    ...card.deepDive.split(/\n+/).map((text, i) => part(`deeper-${i}`, true, text)),
  ];
}

/** What the audio guide says for one idea, so it can pause and carry on. The deeper part comes last, so adding it never moves a line. */
export function scriptFor(card: Words & Pick<Card, 'headline'>, book: Pick<Book, 'author' | 'shortTitle'>, deeper: boolean) {
  const headline = /[.!?]$/.test(card.headline) ? card.headline : `${card.headline}.`;
  const parts = partsOf(card).filter((part) => deeper || !part.deeper);
  const fromBook = (text: string) => (quoteLanguage(card) === 'en' ? `From the book: ${text}` : t('From the book: {text}', { text }));
  return [
    headline,
    `${book.author}, ${book.shortTitle}.`,
    ...parts.flatMap(({ name, lines }) => lines.map(({ text }, i) => (name === 'quote' && i === 0 ? fromBook(text) : text))),
  ];
}

/** The language of each line in the script, for the voice. */
export function languagesOf(card: Words): (at: number) => Language {
  const english = new Set(partsOf(card).flatMap(({ name, lines }) => (name === 'quote' && quoteLanguage(card) === 'en' ? lines.map(({ at }) => at) : [])));
  return (at) => (english.has(at) ? 'en' : (card.language ?? 'en'));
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
  for (const piece of text.trim().split(/(?<=[.!?…](?:["”’“‘)]|\s?»)?)\s+(?=(?:["“‘(„‚]|«\s?|[¿¡]|—\s)*[\p{Lu}0-9])/u)) {
    const before = parts.at(-1);
    if (before && /(?:^|\s)(?:\p{Lu}|Mr|Mrs|Ms|Dr|St|No|vs|[Ss]ig|[Dd]ott|[Pp]rof|cap|pag|Sr|Sra|Ud|bzw|Nr|Kap|гл|стр|св)\.$/u.test(before)) parts[parts.length - 1] = `${before} ${piece}`;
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

/** Where each language is best spoken from, the best first. Spanish here is that of the Americas, so Spain comes after everything else. */
const REGIONS: Record<Language, string[]> = { en: ['US', 'GB'], it: ['IT'], es: ['US', 'MX', '419'], ru: ['RU'], fr: ['FR'], de: ['DE'] };
/** Apple's comic voices, which come in every language and before the real ones. */
const COMIC = /^(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i;

const speaks = (voice: Voice, language: Language) => voice.language.toLowerCase().split(/[-_]/)[0] === language;
export const hasVoice = (voices: Voice[], language: Language) => voices.some((voice) => speaks(voice, language));

/**
 * The most natural voice for a language on this device. English only names one that stands out, and leaves the rest to the device.
 * For any other language the best there is, because the device's own choice may speak another language.
 */
export function bestVoice(voices: Voice[], language: Language = 'en') {
  const region = (v: Voice) => {
    const place = REGIONS[language].indexOf(v.language.split(/[-_]/)[1]?.toUpperCase() ?? '');
    if (language !== 'es') return place >= 0 ? 1 : 0;
    return place >= 0 ? 30 - place * 10 : /[-_]ES\b/i.test(v.language) ? 0 : 5;
  };
  const rank = (v: Voice) => (/enhanced|premium|natural|neural/i.test(`${v.quality} ${v.name}`) ? 4 : 0) + (/google/i.test(v.name) ? 2 : 0) + region(v) - (language !== 'en' && COMIC.test(v.name) ? 3 : 0);
  const [best] = voices.filter((v) => speaks(v, language)).sort((a, b) => rank(b) - rank(a));
  return best && (language !== 'en' || rank(best) > 1) ? best : undefined;
}
