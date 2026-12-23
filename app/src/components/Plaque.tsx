import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { t } from '../i18n';
import { fonts, sheet } from '../theme';

/** Height of the picture divided by its width, and where the bronze lies in it, as fractions of its width and height. */
const SHAPE = 0.74;
const BRONZE = { left: 0.084, top: 0.144, width: 0.836, height: 0.701 };
/** Where words may be cut. */
const PLATE = { side: 0.13, end: 0.24 };

/** Cut into the bronze as an engraver would: long names smaller. */
function Picture({ name, line, caption, width }: { name: string; line: string; caption?: string; width: number }) {
  const size = Math.min(width * 0.098, (width * 1.42) / Math.max(name.length, 8));
  const small = width * (caption ? 0.035 : 0.047);
  return (
    <View style={{ width, height: width * SHAPE }}>
      <Image source={require('../../assets/museum/plaque.jpg')} style={StyleSheet.absoluteFill} />
      <View style={[styles.plate, { left: PLATE.side * width, right: PLATE.side * width, top: PLATE.end * width * SHAPE, bottom: PLATE.end * width * SHAPE }]}>
        {caption && <Text style={[styles.cut, styles.small, { fontSize: width * 0.031, lineHeight: width * 0.05, letterSpacing: width * 0.0045 }]}>{caption}</Text>}
        <Text numberOfLines={1} style={[styles.cut, { fontSize: size, lineHeight: size * 1.3 }]}>
          {name}
        </Text>
        <Text numberOfLines={2} style={[styles.cut, styles.small, { fontSize: small, lineHeight: small * 1.5 }]}>
          {line}
        </Text>
      </View>
    </View>
  );
}

/** The bronze plaque of a museum contributor, on its wall. `thanks` says what for. */
export function Plaque({ name, thanks, width }: { name: string; thanks: string; width: number }) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${t('Bronze plaque: {name}, museum contributor.', { name })} ${thanks}`}>
      <Picture name={name} line={thanks} caption={t('MUSEUM CONTRIBUTOR')} width={width} />
    </View>
  );
}

/** Only the bronze, for a corner of another screen. */
export function SmallPlaque({ name, width }: { name: string; width: number }) {
  const whole = width / BRONZE.width;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={t('Bronze plaque: brought by {name}, museum contributor', { name })} style={{ width, height: whole * SHAPE * BRONZE.height, overflow: 'hidden', borderRadius: 3 }}>
      <View style={{ position: 'absolute', left: -BRONZE.left * whole, top: -BRONZE.top * whole * SHAPE }}>
        <Picture name={name} line={t('Museum contributor')} width={whole} />
      </View>
    </View>
  );
}

const styles = sheet(() => ({
  plate: { position: 'absolute', alignItems: 'center', justifyContent: 'center', gap: 4 },
  // Dark in the cut, with light on its lower edge
  cut: { fontFamily: fonts.display, color: '#1C1006', textAlign: 'center', textShadowColor: 'rgba(255,214,150,0.4)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 0.5 },
  small: { fontFamily: fonts.text },
}));
