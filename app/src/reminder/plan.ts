import type { Book } from '../content/types';
import { t } from '../i18n/index.ts';
import { dayKey } from '../progress/days.ts';
import { chooseBooks } from '../today/chooseTour.ts';

/** The hours a reader can pick, on a 24-hour clock. */
export const HOURS = [9, 13, 19];
/** Phones keep a limited number of waiting notifications (64 on an iPhone). */
const DAYS_AHEAD = 30;

export type Reminder = { at: Date; title: string; body: string };

/** Off, then each hour in turn, then off again. */
export function nextHour(hour: number | null) {
  return HOURS[hour === null ? 0 : HOURS.indexOf(hour) + 1] ?? null;
}

/**
 * One notification a day, naming the books that will be on show. Today is left out once its hour
 * has passed or the reader has already come. They stop after a month without a visit.
 */
export function planReminders({
  books,
  readPerBook,
  days,
  hour,
  now = new Date(),
}: {
  books: Book[];
  readPerBook: Map<string, number>;
  days: string[];
  hour: number | null;
  now?: Date;
}): Reminder[] {
  if (hour === null) return [];
  const plan: Reminder[] = [];
  for (let i = 0; i <= DAYS_AHEAD; i++) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, hour);
    if (at <= now || days.includes(dayKey(at))) continue;
    // The third book can still change with the day's news
    const [first, second] = chooseBooks(books, readPerBook, dayKey(at)).map((b) => b.shortTitle);
    if (!first || !second) continue;
    plan.push({ at, title: t('Today’s Special is up'), body: t('{first}, {second} and one more', { first, second }) });
  }
  return plan;
}
