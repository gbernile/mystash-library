/** Every language the app has a dictionary for. Which ones visitors are offered is up to catalog.json (`languages`). */
export const LANGUAGES = ['en', 'it', 'es', 'ru', 'fr', 'de'] as const;
export type Language = (typeof LANGUAGES)[number];

/** Each language named in itself. */
export const NATIVE: Record<Language, string> = { en: 'English', it: 'Italiano', es: 'Español', ru: 'Русский', fr: 'Français', de: 'Deutsch' };

export const isLanguage = (x: unknown): x is Language => (LANGUAGES as readonly unknown[]).includes(x);

/** `it-IT`, `IT` and `it_CH` are all Italian. Undefined for a language the app doesn't have. */
export function languageIn(tag: unknown): Language | undefined {
  const start = typeof tag === 'string' ? tag.toLowerCase().split(/[-_]/)[0] : undefined;
  return isLanguage(start) ? start : undefined;
}

/** The languages catalog.json opens to visitors. English is always one of them. */
export function offeredIn(catalog: { languages?: unknown }): Language[] {
  const listed: unknown[] = Array.isArray(catalog.languages) ? catalog.languages : [];
  return LANGUAGES.filter((one) => one === 'en' || listed.includes(one));
}

/** The web address comes first (it is for previews, so any language will do), then the visitor's own choice, then their device. */
export function chooseLanguage({ offered, address, chosen, device }: { offered: Language[]; address?: string | null; chosen?: string | null; device?: string }): Language {
  const asked = languageIn(address);
  if (asked) return asked;
  return [languageIn(chosen), languageIn(device)].find((one) => one && offered.includes(one)) ?? 'en';
}

/** French puts a space inside « » and before ; : ? ! and %. Unbreakable, so that no line starts with the mark alone. */
export const spaced = (text: string) => text.replace(/ (?=[;:?!%»])/g, '\u00a0').replace(/« /g, '«\u00a0');
