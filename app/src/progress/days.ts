/** Local calendar days, written YYYY-MM-DD. */
export function dayKey(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const today = () => dayKey(new Date());

export function daysAgo(n: number, from = new Date()) {
  const date = new Date(from);
  date.setDate(date.getDate() - n);
  return date;
}

/** Days in a row up to today. Yesterday still counts until today is over. */
export function streakFrom(days: string[], now = new Date()) {
  const visited = new Set(days);
  let start = visited.has(dayKey(now)) ? 0 : 1;
  let count = 0;
  while (visited.has(dayKey(daysAgo(start, now)))) {
    count++;
    start++;
  }
  return count;
}
