import { phrase, t } from '../i18n/index.ts';

export const FACES = [
  ['love', '😍', phrase('I love it')],
  ['ok', '🙂', phrase('It’s OK')],
  ['lost', '😕', phrase('Confusing')],
  ['bad', '😣', phrase('I don’t like it')],
] as const;
export type Face = (typeof FACES)[number][0];

export type Note = { id: string; written: string; screen: string; place: string; face: Face | ''; text: string };
export type Outbox = { who: string; waiting: Note[] };

export const EMPTY: Outbox = { who: '', waiting: [] };
const AT_ONCE = 20;

/** Sends the waiting notes, and gives back those that didn't arrive. */
export async function deliver(outbox: Outbox, url: string, device: string): Promise<Note[]> {
  let waiting = outbox.waiting;
  while (waiting.length) {
    const notes = waiting.slice(0, AT_ONCE);
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ who: outbox.who, device, notes }),
      });
      // A site without the notes service may answer any address with a page, so only a clear yes counts
      if (!response.ok || (await response.json()).ok !== true) return waiting;
    } catch {
      return waiting;
    }
    waiting = waiting.slice(AT_ONCE);
  }
  return waiting;
}

export const LONGEST = 3000;

/** The words already in the box, then the ones just spoken. */
export const withSpeech = (before: string, spoken: string[]) =>
  [before.trimEnd(), spoken.map((part) => part.trim()).filter(Boolean).join(' ')].filter(Boolean).join(' ').slice(0, LONGEST);

/** The notes as plain text, to hand over another way. */
export function asText({ who, waiting }: Outbox) {
  const face = (note: Note) => t(FACES.find(([key]) => key === note.face)?.[2] ?? '');
  return waiting.map((n) => [`${n.screen} (#${n.place})`, face(n), n.text, who && t('From {name}', { name: who })].filter(Boolean).join('\n')).join('\n\n');
}

/** What a screen is called in a note. The exact place goes with it, so this only has to be recognisable. */
export function screenName(route: { name: string; params?: unknown }, titleOf: (bookId: string) => string | undefined): string {
  const p = (route.params ?? {}) as { room?: string; bookId?: string; id?: string };
  const title = titleOf(p.bookId ?? p.id?.replace(/-\d+$/, '') ?? '');
  const name = t(NAMES[route.name] ?? route.name);
  const about = p.room ? t(p.room) : title;
  return about ? `${name}: ${about}` : name;
}

const NAMES: Record<string, string> = {
  Topics: phrase('Topic Rooms'),
  Plan: phrase('Floor plan'),
  Works: phrase('List of books'),
  Ideas: phrase('List of ideas'),
  Listen: phrase('Audio guide'),
  Read: phrase('Reading the book'),
  Contents: phrase('Book’s chapters'),
  Edition: phrase('About this edition'),
  Hall: phrase('Lecture Hall'),
  HallTopic: phrase('Lecture Hall'),
  Wall: phrase('Visitors’ Wall'),
  VisitorIdea: phrase('Idea brought by a visitor'),
  MyContent: phrase('My content'),
  Contribute: phrase('Contribute to the museum'),
  Classic: phrase('Bring a classic idea'),
  OfferStory: phrase('A story for a dark window'),
  Collection: phrase('Private collection'),
  Bring: phrase('What you bring'),
  Take: phrase('What you take'),
  Brought: phrase('Something you contributed'),
  Desk: phrase('Settings'),
  Language: phrase('Language'),
  // The names of these in the code are the names a visitor sees
  Entrance: phrase('Entrance'),
  Reception: phrase('Reception'),
  Room: phrase('Room'),
  Idea: phrase('Idea'),
  Window: phrase('Window'),
  Talk: phrase('Talk'),
  Debates: phrase('Debates'),
  Debate: phrase('Debate'),
  Quiz: phrase('Quiz'),
  Guide: phrase('AI guide'),
  Match: phrase('Analyze my content'),
  Book: phrase('Visitors’ Book'),
  About: phrase('About the museum'),
  Closing: phrase('Farewell'),
};
