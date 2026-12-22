const NOISE = new Set(
  'a about all also an and any are as at be been being but by can could did do does for from get had has have how i idea ideas if in into is it its just like me more most my no not of on one or our out should so some than that the their them then there these they thing things this those to too up us was we were what when where which who why will with would you your'.split(' '),
);

const ENDINGS: [RegExp, string][] = [
  [/(..)ies$/, '$1y'],
  [/(..)ied$/, '$1y'],
  [/(.{3})ing$/, '$1'],
  [/(.{3})ed$/, '$1'],
  [/(.{3})ly$/, '$1'],
  [/(..)([^siu])s$/, '$1$2'],
  [/(.{3})e$/, '$1'],
];

/** Brings forms of a word together, so "habits", "studied" and "studying" find "habit" and "study". */
export function root(word: string): string {
  if (word.length < 4) return word;
  let short = word;
  for (const [ending, instead] of ENDINGS) short = short.replace(ending, instead);
  return short.replace(/([bdgmnprt])\1$/, '$1');
}

/** The words of a text that are worth searching for. */
export function rootsOf(text: string): string[] {
  const words = text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']s?\b/g, '')
    .match(/[a-z0-9]+/g);
  return (words ?? []).filter((word) => word.length > 1 && !NOISE.has(word)).map(root);
}
