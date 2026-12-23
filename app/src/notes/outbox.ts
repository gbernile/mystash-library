export const FACES = [
  ['love', '😍', 'I love it'],
  ['ok', '🙂', 'It’s OK'],
  ['lost', '😕', 'Confusing'],
  ['bad', '😣', 'I don’t like it'],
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
  const face = (note: Note) => FACES.find(([key]) => key === note.face)?.[2];
  return waiting.map((n) => [`${n.screen} (#${n.place})`, face(n), n.text, who && `From ${who}`].filter(Boolean).join('\n')).join('\n\n');
}

/** What a screen is called in a note. The exact place goes with it, so this only has to be recognisable. */
export function screenName(route: { name: string; params?: unknown }, titleOf: (bookId: string) => string | undefined): string {
  const p = (route.params ?? {}) as { room?: string; bookId?: string; id?: string };
  const title = titleOf(p.bookId ?? p.id?.replace(/-\d+$/, '') ?? '');
  const name = NAMES[route.name] ?? route.name;
  const about = p.room ?? title;
  return about ? `${name}: ${about}` : name;
}

const NAMES: Record<string, string> = {
  Topics: 'Topic Rooms',
  Plan: 'Floor plan',
  Works: 'List of books',
  Ideas: 'List of ideas',
  Listen: 'Audio guide',
  Read: 'Reading the book',
  Contents: 'Book’s chapters',
  Edition: 'About this edition',
  Hall: 'Lecture Hall',
  HallTopic: 'Lecture Hall',
  Wall: 'Visitors’ Wall',
  VisitorIdea: 'Idea brought by a visitor',
  MyContent: 'My content',
  Contribute: 'Contribute to the museum',
  Classic: 'Bring a classic idea',
  OfferStory: 'A story for a dark window',
  Collection: 'Private collection',
  Bring: 'What you bring',
  Take: 'What you take',
  Brought: 'Something you contributed',
  Desk: 'Settings',
  Guide: 'AI guide',
  Match: 'Analyze my content',
  Book: 'Visitors’ Book',
  About: 'About the museum',
  Closing: 'Farewell',
};
