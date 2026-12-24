import type { Language } from './languages';

/** The language the phone is set to, such as "it-IT". */
export const deviceLanguage = (): string | undefined => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale;
  } catch {
    return undefined;
  }
};

/** Only a web page has an address. */
export const addressLanguage = (): string | null => null;
export const keepInAddress = (_language: Language) => {};
/** Tells the page which language it is in. */
export const markPage = (_language: Language) => {};
