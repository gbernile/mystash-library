/** Everything is keyed by card ID, so new or longer decks never reset anyone's progress. */
export type Saved = {
  read: string[];
  /** `language` is the headline's, unless it is English. */
  kept: { id: string; headline: string; language?: string }[];
  days: string[];
  quizzes: Record<string, boolean>;
  /** The line you reached in each whole book. */
  bookmarks: Record<string, number>;
  /** Today's three ideas, fixed once chosen. */
  tour: { day: string; ids: string[] } | null;
  /** The last day on which the app opened with Today's Special by itself. */
  greeted: string | null;
  /** `special` is whether the first visit of a day starts there. `reminder` is the hour of the daily notification, or null for none. `speed` and `deeper` are the audio guide's: how fast it reads, and whether it reads "Go deeper" too. `language` is the one the visitor chose, or null while the museum follows the device. `plugin` is whether the reader says their AI has the museum plugin. */
  settings: { window: boolean; special: boolean; largeText: boolean; plugin: boolean; reminder: number | null; speed: number; deeper: boolean; language: string | null };
};

export const EMPTY: Saved = {
  read: [],
  kept: [],
  days: [],
  quizzes: {},
  bookmarks: {},
  tour: null,
  greeted: null,
  settings: { window: true, special: false, largeText: false, plugin: false, reminder: null, speed: 1, deeper: false, language: null },
};

const isRecord = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const strings = (x: unknown) => (Array.isArray(x) ? x.filter((one): one is string => typeof one === 'string') : null);

/** Reads what was saved. Null when it is damaged; `whole` is false when only some of it could be used. */
export function parseSaved(text: string): { saved: Saved; whole: boolean } | null {
  let stored: unknown;
  try {
    stored = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(stored)) return null;
  let whole = true;
  /** A part that was never saved is fine. One that makes no sense is not. */
  const part = <T>(value: unknown, read: (value: unknown) => T | null, empty: T): T => {
    if (value === undefined) return empty;
    const found = read(value);
    if (found === null) whole = false;
    return found ?? empty;
  };
  const kept = (x: unknown) => (Array.isArray(x) ? x.filter((k): k is Saved['kept'][number] => typeof k?.id === 'string' && typeof k.headline === 'string') : null);
  const record = <T>(x: unknown) => (isRecord(x) ? (x as Record<string, T>) : null);
  const { tour } = stored;
  const ids = isRecord(tour) ? strings(tour.ids) : null;
  const saved: Saved = {
    read: part(stored.read, strings, EMPTY.read),
    kept: part(stored.kept, kept, EMPTY.kept),
    days: part(stored.days, strings, EMPTY.days),
    quizzes: part(stored.quizzes, record<boolean>, EMPTY.quizzes),
    bookmarks: part(stored.bookmarks, record<number>, EMPTY.bookmarks),
    tour: isRecord(tour) && typeof tour.day === 'string' && ids ? { day: tour.day, ids } : null,
    greeted: typeof stored.greeted === 'string' ? stored.greeted : null,
    settings: { ...EMPTY.settings, ...part(stored.settings, record<never>, {}) },
  };
  return { saved, whole };
}

const union = (theirs: string[], mine: string[]) => {
  const extra = mine.filter((one) => !theirs.includes(one));
  return extra.length ? [...theirs, ...extra] : theirs;
};

/** Another tab has just saved. What only grows is joined; for the rest, the last change counts. */
export function join(mine: Saved, theirs: Saved): Saved {
  const quizzes = Object.entries(mine.quizzes).filter(([id]) => !(id in theirs.quizzes));
  return {
    ...theirs,
    read: union(theirs.read, mine.read),
    days: union(theirs.days, mine.days),
    quizzes: quizzes.length ? { ...theirs.quizzes, ...Object.fromEntries(quizzes) } : theirs.quizzes,
  };
}
