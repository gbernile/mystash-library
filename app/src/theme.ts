import { Platform, StyleSheet, useWindowDimensions } from 'react-native';

import { language } from './i18n';

export const colors = {
  night: '#080504',
  ivory: '#F1E7D8',
  soft: '#CDBFAB',
  amber: '#E0A06A',
  line: 'rgba(241,231,216,0.2)',
  ink: '#2B1D14',
  inkSoft: '#5C4836',
  penInk: '#26345A',
  stamp: '#8E1F17',
};

const LATIN = {
  display: 'LibreCaslonCondensed_400Regular',
  text: 'LibreCaslonText_400Regular',
  italic: 'LibreCaslonText_400Regular_Italic',
  hand: 'HomemadeApple_400Regular',
};
/** None of the museum's own fonts has Russian letters. These come closest among those that do. */
const CYRILLIC: typeof LATIN = {
  display: 'Oranienbaum_400Regular',
  text: 'PTSerif_400Regular',
  italic: 'PTSerif_400Regular_Italic',
  hand: 'MarckScript_400Regular',
};
const current = () => (language() === 'ru' ? CYRILLIC : LATIN);

/** The fonts of the language on show. In styles they need sheet(), which looks them up again when it changes. App.tsx loads the files. */
export const fonts = {
  get display() {
    return current().display;
  },
  get text() {
    return current().text;
  },
  get italic() {
    return current().italic;
  },
  get hand() {
    return current().hand;
  },
};

/** StyleSheet.create for styles with a font in them. They are made once for each set of fonts. */
export function sheet<const T extends Parameters<typeof StyleSheet.create>[0]>(make: () => T): T {
  const made = new Map<object, T>();
  const styles = () => {
    const set = current();
    if (!made.has(set)) made.set(set, StyleSheet.create(make()) as unknown as T);
    return made.get(set)!;
  };
  const now = {} as T;
  for (const name of Object.keys(styles()) as (keyof T)[]) Object.defineProperty(now, name, { enumerable: true, get: () => styles()[name] });
  return now;
}

/** The app is drawn for a phone; on a wide browser window it stays a phone-wide column. */
export const MAX_WIDTH = 430;

export function useStage() {
  const { width, height } = useWindowDimensions();
  return { width: Platform.OS === 'web' ? Math.min(width, MAX_WIDTH) : width, height };
}
