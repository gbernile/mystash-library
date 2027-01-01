import type { Card } from '../content/types';
import { languageName } from '../guide/question.ts';
import { language, phrase, t } from '../i18n/index.ts';

/** A classic idea, with everything the museum's own cards have. Years are typed as text: an ancient author may have died "about 135". */
export type Classic = {
  headline: string;
  insight: string;
  author: string;
  died: string;
  work: string;
  edition: string;
  year: string;
  quote: string;
  place: string;
  link: string;
  today: string;
  takeaway: string;
  question: string;
  right: string;
  wrong1: string;
  wrong2: string;
  room: string;
  name: string;
};
/** A news story for an idea whose window is dark. `card` is the idea's id. */
export type Offer = { card: string; link: string; why: string; name: string };
/**
 * What this device remembers of something it sent, word for word. `key` is the secret half: with it, it can be taken back.
 * `back` says that it was. Ones sent before the words were kept have only their headline.
 */
export type Sent = { ref: string; key: string; headline: string; day: string; idea?: Classic; offer?: Offer; back?: boolean };

/** What isn't chosen is deleted from the letter box after this long (hosting/contribute.mjs). */
const WAITS = 180 * 24 * 60 * 60 * 1000;
export type Standing = 'wall' | 'window' | 'leaving' | 'checking' | 'yours';
/** Where a contribution stands. Until the museum shows it, and after, it belongs to this device alone. */
export function standing({ ref, day, back }: Sent, ideas: { ref: string }[], stories: { ref: string }[], now = Date.now()): Standing {
  const shown = ideas.some((x) => x.ref === ref) ? 'wall' : stories.some((x) => x.ref === ref) ? 'window' : undefined;
  if (shown) return back ? 'leaving' : shown;
  return !back && now - Date.parse(day) < WAITS ? 'checking' : 'yours';
}

/** The museum's rooms, in the words the letter box knows. */
export const ROOM_NAMES = ['Philosophy', 'Strategy', 'Psychology', 'Economics', 'Literature', 'History', 'Science'];

export const BLANK: Classic = {
  headline: '', insight: '', author: '', died: '', work: '', edition: '', year: '', quote: '', place: '', link: '',
  today: '', takeaway: '', question: '', right: '', wrong1: '', wrong2: '', room: '', name: '',
};
export const NO_OFFER: Offer = { card: '', link: '', why: '', name: '' };
/** The museum's letter box cuts at the same lengths (hosting/contribute.mjs). */
export const LONGEST: Record<keyof Classic, number> = {
  headline: 90, insight: 900, author: 90, died: 40, work: 160, edition: 200, year: 40, quote: 1200, place: 160, link: 500,
  today: 1800, takeaway: 300, question: 200, right: 200, wrong1: 200, wrong2: 200, room: 20, name: 60,
};
export const LONGEST_OFFER = { link: 500, why: 300, name: 60 };

/** Free to use everywhere: the author gone for eighty years, and the edition out of copyright in the United States too. */
export const LAST_DEATH = 1945;
export const LAST_EDITION = 1930;
const newest = (text: string) => Math.max(0, ...(text.match(/\d+/g) ?? []).map(Number));
const isLink = (text: string) => /^https:\/\/[^\s/]+\.[^\s/]+/i.test(text.trim());

/** What is still missing or can't be accepted, in words for the visitor. */
export function missing(idea: Classic, agreed: boolean): string | null {
  const has = (field: keyof Classic, least = 1) => idea[field].trim().length >= least;
  if (!has('author') || !has('work')) return t('Say who wrote it, and in which book.');
  if (!has('died')) return t('When did the author die? A rough year will do.');
  if (!newest(idea.died) || newest(idea.died) > LAST_DEATH) return t('The museum hangs only authors who died before {year}. Their words belong to everyone.', { year: LAST_DEATH + 1 });
  if (!has('edition') || !has('year')) return t('Which edition is the quotation from, and when was it published?');
  if (!newest(idea.year) || newest(idea.year) > LAST_EDITION) return t('That edition may still be under copyright. Look for one published before {year}.', { year: LAST_EDITION + 1 });
  if (!has('headline')) return t('Give the idea a headline.');
  if (!has('insight', 60)) return t('Explain the idea a little more. Two or three sentences are enough.');
  if (!has('quote', 20)) return t('Add the author’s own words, exactly as the book has them.');
  if (!has('place')) return t('Say where in the book the quotation stands, such as the chapter.');
  if (!isLink(idea.link)) return t('Add a link to a page where the quotation can be read. It starts with https://');
  if (!has('today', 60)) return t('Say why it matters today, in a few sentences.');
  if (!has('takeaway')) return t('Add something a reader could try.');
  if (!has('question') || !has('right') || !has('wrong1') || !has('wrong2')) return t('The question needs one right answer and two wrong ones.');
  if (!has('room')) return t('Choose the room it belongs in.');
  if (!has('name')) return t('Which name should go on the plaque? A first name or a pen name is fine.');
  if (!agreed) return t('Please tick the box above, so that the museum may hang it.');
  return null;
}

export function missingOffer(offer: Offer, agreed: boolean): string | null {
  if (!offer.card) return t('Choose an idea first.');
  if (!isLink(offer.link)) return t('Paste the story’s link. It starts with https://');
  if (offer.why.trim().length < 20) return t('Say in a sentence how the story and the idea meet.');
  if (!offer.name.trim()) return t('Which name should stand beside it? A first name or a pen name is fine.');
  if (!agreed) return t('Please tick the box above, so that the museum may show it.');
  return null;
}

/**
 * How the visitor's AI marks each part of its answer, and what belongs there. The marks are English in every language,
 * so that readAnswer() can count on them; only what belongs there is translated.
 */
const PARTS: [keyof Classic, string, string][] = [
  ['headline', 'HEADLINE', phrase('the idea as one short, plain sentence of at most 10 words')],
  ['insight', 'IDEA', phrase('what the author means, in 2 to 4 plain sentences of your own')],
  ['author', 'AUTHOR', phrase('full name')],
  ['died', 'AUTHOR DIED', phrase('year')],
  ['work', 'BOOK', phrase('title')],
  ['edition', 'EDITION', phrase('translator with year of death if there is one, and publisher')],
  ['year', 'PUBLISHED', phrase('year of this edition')],
  ['quote', 'QUOTATION', phrase('the author’s exact words, 15 to 90 of them')],
  ['place', 'WHERE', phrase('chapter or section')],
  ['link', 'LINK', phrase('the page where you read the quotation')],
  ['today', 'WHY IT MATTERS TODAY', phrase('two short paragraphs')],
  ['takeaway', 'SOMETHING TO TRY', phrase('one small thing to do today')],
  ['question', 'QUESTION', phrase('one question that checks whether the idea was understood')],
  ['right', 'RIGHT ANSWER', phrase('one sentence')],
  ['wrong1', 'WRONG ANSWER 1', phrase('believable, and as long as the right one')],
  ['wrong2', 'WRONG ANSWER 2', phrase('the same')],
  ['room', 'ROOM', phrase('one of {rooms}')],
];

/** Asks the visitor's own AI to prepare the whole card. */
export function classicMessage(wish: string, plugin: boolean, webUrl?: string): string {
  return [
    `${t('Help me bring a classic idea to the Museum of Human Ideas{address}. What I have in mind:', { address: webUrl ? ` (${webUrl})` : '' })} ${wish.trim()}`,
    t(
      'The rules: the author, and the translator if there is one, died before {death}, and the edition was published before {edition}. Find the book on the web, best at Project Gutenberg, Standard Ebooks, Wikisource or the Internet Archive, and copy the quotation from that page word for word, never from memory. If you can’t open the page, or the rules rule it out, tell me and stop.',
      { death: LAST_DEATH + 1, edition: LAST_EDITION + 1 },
    ),
    plugin
      ? t('Before you write, search the museum, which I’ve added to you as a plugin or connector. If it already has this idea from this author, show me that one and suggest another idea instead.')
      : '',
    t('Write in plain {language} for a curious reader, fair to all sides. Then answer with exactly these lines, and nothing else:', { language: language() === 'en' ? 'American English' : languageName() }),
    PARTS.map(([, label, what]) => `${label}: (${t(what, { rooms: ROOM_NAMES.join(', ') })})`).join('\n'),
    language() !== 'en' &&
      t('Keep the words in capitals and the name of the room in English, exactly as they stand above. Leave the quotation in the language of the page you copied it from. Write everything else in {language}.', { language: languageName() }),
  ]
    .filter(Boolean)
    .join('\n\n');
}

const LABELS = new Map(PARTS.map(([field, label]) => [label, field]));
const LINE = new RegExp(`^[\\s*#>_-]*(${[...LABELS.keys()].sort((a, b) => b.length - a.length).join('|')})[\\s*_]*:[\\s*_]*(.*)$`, 'i');

/** Reads the AI's answer back into the card's fields. Empty when it isn't such an answer. */
export function readAnswer(text: string): Partial<Classic> {
  const found: Partial<Classic> = {};
  let field: keyof Classic | undefined;
  for (const line of text.split(/\r?\n/)) {
    const part = LINE.exec(line);
    if (part) field = LABELS.get(part[1]!.toUpperCase());
    if (field) found[field] = part ? part[2]! : `${found[field]}\n${line}`;
  }
  for (const key of Object.keys(found) as (keyof Classic)[]) {
    let words = found[key]!.trim().replace(/\n{3,}/g, '\n\n').replace(/\*\*/g, '');
    if (key === 'quote') words = words.replace(/^["“”„]+|["“”]+$/g, '');
    // An app may write a link as [name](address)
    if (key === 'link') words = /https:\/\/[^\s)\]>]+/.exec(words)?.[0] ?? words;
    if (key === 'room') words = ROOM_NAMES.find((room) => [room, t(room)].some((name) => words.toLowerCase().includes(name.toLowerCase()))) ?? '';
    found[key] = words.slice(0, LONGEST[key]);
  }
  return found;
}

const RUN = 6;
const runs = (text: string) => {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return new Set(words.slice(RUN - 1).map((_, i) => words.slice(i, i + RUN).join(' ')));
};
/** An idea of the museum's that already stands on the same passage. */
export function samePassage(quote: string, cards: Card[]): Card | undefined {
  const mine = runs(quote);
  return cards.find((card) => {
    // A visitor may bring the passage in English or in their own language
    return [card.sourceQuote, card.original ?? ''].some((words) => {
      const theirs = runs(words);
      const shared = [...mine].filter((run) => theirs.has(run)).length;
      return shared > 0 && shared >= 0.4 * Math.min(mine.size, theirs.size);
    });
  });
}

const code = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, '0')).join('');
export const newCodes = () => ({ ref: code(), key: code() });

export type Answer = 'arrived' | 'enough' | 'failed';

async function post(method: 'POST' | 'DELETE', url: string, body: object): Promise<Answer> {
  try {
    const response = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (response.status === 429) return 'enough';
    // A site without the letter box may answer any address with a page, so only a clear yes counts
    return response.ok && (await response.json()).ok === true ? 'arrived' : 'failed';
  } catch {
    return 'failed';
  }
}

type Codes = { ref: string; key: string };
export const sendIdea = (url: string, idea: Classic, codes: Codes) => post('POST', url, { kind: 'classic', ...idea, ...codes, agreed: true });
export const sendOffer = (url: string, offer: Offer, codes: Codes) => post('POST', url, { kind: 'story', ...offer, ...codes, agreed: true });
export const takeBack = (url: string, { ref, key }: Sent) => post('DELETE', url, { ref, key });
