export const notesUrl = (_webUrl?: string): string | undefined => '/api/notes';

/** Only the kind of browser and computer, never its full description. */
export function deviceName() {
  const agent = navigator.userAgent;
  const first = (kinds: [RegExp, string][]) => kinds.find(([pattern]) => pattern.test(agent))?.[1] ?? 'other';
  const browser = first([[/Edg/, 'Edge'], [/SamsungBrowser/, 'Samsung'], [/Firefox|FxiOS/, 'Firefox'], [/Chrome|CriOS/, 'Chrome'], [/Safari/, 'Safari']]);
  const system = first([[/Android/, 'Android'], [/iPhone|iPad/, 'iOS'], [/Windows/, 'Windows'], [/Mac/, 'Mac'], [/Linux/, 'Linux']]);
  return `${browser} on ${system}`;
}
