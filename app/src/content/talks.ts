/** One talk for each book, from talks.json. It names the talk; the film itself stays with TED or YouTube. */
export type Talk = {
  title: string;
  /** Left out when several people speak, or none is named. */
  speaker?: string;
  /** Who made it, such as TED-Ed or a university. */
  channel: string;
  minutes?: number;
  /** The number of the idea in the book's deck that the talk is closest to. */
  idea: number;
  why: string;
} & ({ ted: string; youtube?: undefined } | { youtube: string; ted?: undefined });

/** Only plain names reach a web address, whatever the file says. */
const isTalk = (x: Partial<Talk> | null | undefined): x is Talk =>
  !!x &&
  [x.title, x.channel, x.why].every((text) => typeof text === 'string' && text) &&
  Number.isInteger(x.idea) &&
  (/^[a-z0-9_]+$/.test(x.ted ?? '') || /^[\w-]{11}$/.test(x.youtube ?? ''));

export function talksIn(file: unknown): Map<string, Talk> {
  const talks = (file as { talks?: Record<string, Partial<Talk>> } | null)?.talks;
  return new Map(Object.entries(talks && typeof talks === 'object' ? talks : {}).filter((entry): entry is [string, Talk] => isTalk(entry[1])));
}

export const siteOf = (talk: Talk) => (talk.ted ? 'TED' : 'YouTube');

/** The talk's own page, where it was published. */
export const pageOfTalk = (talk: Talk) => (talk.ted ? `https://www.ted.com/talks/${talk.ted}` : `https://www.youtube.com/watch?v=${talk.youtube}`);

/** The official player. The YouTube one is its "privacy-enhanced" address, which sets no cookies before play. */
export const playerOf = (talk: Talk) =>
  talk.ted ? `https://embed.ted.com/talks/${talk.ted}` : `https://www.youtube-nocookie.com/embed/${talk.youtube}?autoplay=1&playsinline=1&rel=0`;

export const byline = (talk: Talk) => [talk.speaker, talk.channel, talk.minutes && `${talk.minutes} min`].filter(Boolean).join(' · ');

export const ideaOf = (bookId: string, talk: Talk) => `${bookId}-${String(talk.idea).padStart(3, '0')}`;
