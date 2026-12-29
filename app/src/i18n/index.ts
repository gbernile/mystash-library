import de from './de.ts';
import es from './es.ts';
import fr from './fr.ts';
import it from './it.ts';
import { spaced, type Language } from './languages.ts';
import ru from './ru.ts';

export { LANGUAGES, NATIVE, type Language } from './languages.ts';

/** The forms of a phrase that counts something, by the language's own rules: Italian needs `one` and `other`, Russian `one`, `few`, `many` and `other`. */
export type Forms = { one?: string; few?: string; many?: string; other: string };
/** The museum's words in one language. The key is the English sentence. What is missing shows in English. */
export type Dictionary = Record<string, string | Forms>;

const inFrench: Dictionary = Object.fromEntries(
  Object.entries(fr).map(([key, words]) => [key, typeof words === 'string' ? spaced(words) : (Object.fromEntries(Object.entries(words).map(([form, text]) => [form, spaced(text)])) as Forms)]),
);
const DICTIONARIES: Record<Language, Dictionary> = { en: {}, it, es, ru, fr: inFrench, de };

/**
 * The language on show. It is chosen in content/LibraryProvider.tsx, which draws the whole museum again when it changes,
 * so words must be looked up while drawing and never when a file loads. Constants hold them in phrase().
 */
let current: Language = 'en';
export const language = () => current;
export const setLanguage = (next: Language) => void (current = next);

/** For dates and voices. English stays as the device has it. */
const LOCALES: Record<Language, string> = { en: 'en-US', it: 'it-IT', es: 'es-US', ru: 'ru-RU', fr: 'fr-FR', de: 'de-DE' };
export const localeOf = (which: Language) => LOCALES[which];

type Vars = Record<string, string | number>;
const fill = (text: string, vars?: Vars) => (vars ? text.replace(/\{(\w+)\}/g, (all, name: string) => (name in vars ? String(vars[name]) : all)) : text);

/** The museum's words in the visitor's language: t('Idea {n} of {count}', { n, count }). */
export function t(english: string, vars?: Vars): string {
  const found = DICTIONARIES[current][english];
  return fill(typeof found === 'string' ? found : (found?.other ?? english), vars);
}

/** Marks words kept in a constant, so that the tests find them. t() translates them when they are shown. */
export const phrase = <T extends string>(english: T): T => english;

/** Which form a number takes. Not every phone has Intl.PluralRules. */
export function formFor(which: Language, n: number): keyof Forms {
  if (which === 'fr') return n < 2 ? 'one' : 'other';
  if (which !== 'ru') return n === 1 ? 'one' : 'other';
  const ten = n % 10;
  const hundred = n % 100;
  if (ten === 1 && hundred !== 11) return 'one';
  return ten >= 2 && ten <= 4 && (hundred < 12 || hundred > 14) ? 'few' : 'many';
}

/** Words that change with a number: plural(n, '{n} idea', '{n} ideas'). The dictionaries know them by the second. */
export function plural(n: number, one: string, other: string, vars?: Vars): string {
  const found = DICTIONARIES[current][other];
  const text = !found ? (n === 1 ? one : other) : typeof found === 'string' ? found : (found[formFor(current, n)] ?? found.other);
  return fill(text, { n, ...vars });
}

/** A number as the language writes it, such as 1,25. */
export const number = (n: number) => (current === 'en' ? String(n) : n.toLocaleString(localeOf(current)));
