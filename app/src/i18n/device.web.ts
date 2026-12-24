import type { Language } from './languages';

export const deviceLanguage = (): string | undefined => navigator.language;

/** museum.continuami.com/?lang=it shows the museum in Italian, also before Italian is offered to everyone. */
export const addressLanguage = (): string | null => new URLSearchParams(window.location.search).get('lang');

/** Once the visitor has chosen, an address that names a language must name that one, or the next reload would undo the choice. */
export function keepInAddress(language: Language) {
  const address = new URL(window.location.href);
  if (!address.searchParams.has('lang')) return;
  address.searchParams.set('lang', language);
  window.history.replaceState(window.history.state, '', address);
}

/** For screen readers, and so that browsers don't offer to translate a page that already is. */
export function markPage(language: Language) {
  document.documentElement.lang = language;
}
