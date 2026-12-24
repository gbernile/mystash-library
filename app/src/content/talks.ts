import { language, t } from '../i18n/index.ts';

/** Where a film is. It stays with TED or YouTube; the museum only names it. */
export type Film = { title: string } & ({ ted: string; youtube?: undefined } | { youtube: string; ted?: undefined });

/** One talk for each book, from talks.json. */
export type Talk = Film & {
  /** Left out when several people speak, or none is named. */
  speaker?: string;
  /** Who made it, such as TED-Ed or a university. */
  channel: string;
  minutes?: number;
  /** The number of the idea in the book's deck that the talk is closest to. */
  idea: number;
  why: string;
};

/** A recorded debate on one question, also from talks.json. It goes with ideas, from whichever books they come. */
export type Debate = Film & {
  id: string;
  question: string;
  /** The topic it is listed under. */
  room: string;
  /** Left out when the title doesn't name them. */
  speakers?: string;
  channel: string;
  minutes?: number;
  why: string;
  /** Ids of the ideas it argues about. */
  ideas: string[];
};

const areWords = (...texts: unknown[]) => texts.every((text) => typeof text === 'string' && text);

/** Only plain names reach a web address, whatever the file says. */
const isFilm = (x: Partial<Film>) => areWords(x.title) && (/^[a-z0-9_]+$/.test(x.ted ?? '') || /^[\w-]{11}$/.test(x.youtube ?? ''));

const isTalk = (x: Partial<Talk> | null | undefined): x is Talk => !!x && isFilm(x) && areWords(x.channel, x.why) && Number.isInteger(x.idea);

const isDebate = (x: Partial<Debate> | null | undefined): x is Debate =>
  !!x && isFilm(x) && areWords(x.question, x.room, x.channel, x.why) && Array.isArray(x.ideas) && areWords(...x.ideas);

export function talksIn(file: unknown): Map<string, Talk> {
  const talks = (file as { talks?: Record<string, Partial<Talk>> } | null)?.talks;
  return new Map(Object.entries(talks && typeof talks === 'object' ? talks : {}).filter((entry): entry is [string, Talk] => isTalk(entry[1])));
}

export function debatesIn(file: unknown): Debate[] {
  const debates = (file as { debates?: Record<string, Partial<Debate>> } | null)?.debates;
  return Object.entries(debates && typeof debates === 'object' ? debates : {})
    .map(([id, debate]) => ({ ...debate, id }) as Partial<Debate>)
    .filter(isDebate);
}

export const siteOf = (talk: Film) => (talk.ted ? 'TED' : 'YouTube');

/** The film's own page, where it was published. */
export const pageOfFilm = (talk: Film) => (talk.ted ? `https://www.ted.com/talks/${talk.ted}` : `https://www.youtube.com/watch?v=${talk.youtube}`);

/** The official player. The YouTube one is its "privacy-enhanced" address, which sets no cookies before play. */
export const playerOf = (talk: Film) =>
  talk.ted ? `https://embed.ted.com/talks/${talk.ted}` : `https://www.youtube-nocookie.com/embed/${talk.youtube}?autoplay=1&playsinline=1&rel=0`;

/** Who speaks, where it comes from and how long it takes. All of them are in English, which matters once the museum isn't. */
export const byline = (film: Talk | Debate) => {
  const who = 'ideas' in film ? film.speakers : film.speaker;
  return [who, film.channel, film.minutes && `${film.minutes} min`, language() !== 'en' && t('in English')].filter(Boolean).join(' · ');
};

export const ideaOf = (bookId: string, talk: Talk) => `${bookId}-${String(talk.idea).padStart(3, '0')}`;
