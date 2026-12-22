import { Platform, useWindowDimensions } from 'react-native';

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

export const fonts = {
  display: 'LibreCaslonCondensed_400Regular',
  text: 'LibreCaslonText_400Regular',
  italic: 'LibreCaslonText_400Regular_Italic',
  hand: 'HomemadeApple_400Regular',
};

/** The app is drawn for a phone; on a wide browser window it stays a phone-wide column. */
export const MAX_WIDTH = 430;

export function useStage() {
  const { width, height } = useWindowDimensions();
  return { width: Platform.OS === 'web' ? Math.min(width, MAX_WIDTH) : width, height };
}
