import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { fonts } from '../theme';

/** Where the bronze lies in the picture, as fractions of its width and height. */
const PLATE = { left: 0.13, right: 0.13, top: 0.24, bottom: 0.24 };

/** The bronze plaque of a museum contributor. `thanks` says what for. */
export function Plaque({ name, thanks, width }: { name: string; thanks: string; width: number }) {
  // Long names are cut smaller, as an engraver would
  const size = Math.min(width * 0.098, (width * 1.42) / Math.max(name.length, 8));
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`Bronze plaque: ${name}, museum contributor. ${thanks}`} style={{ width, height: width * 0.74 }}>
      <Image source={require('../../assets/museum/plaque.jpg')} style={StyleSheet.absoluteFill} />
      <View style={[styles.plate, { left: PLATE.left * width, right: PLATE.right * width, top: PLATE.top * width * 0.74, bottom: PLATE.bottom * width * 0.74 }]}>
        <Text style={[styles.cut, styles.small, { fontSize: width * 0.031, lineHeight: width * 0.05, letterSpacing: width * 0.0045 }]}>MUSEUM CONTRIBUTOR</Text>
        <Text numberOfLines={1} style={[styles.cut, { fontSize: size, lineHeight: size * 1.3 }]}>
          {name}
        </Text>
        <Text numberOfLines={2} style={[styles.cut, styles.thanks, { fontSize: width * 0.035, lineHeight: width * 0.052 }]}>
          {thanks}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  plate: { position: 'absolute', alignItems: 'center', justifyContent: 'center', gap: 4 },
  // Dark in the cut, with light on its lower edge
  cut: { fontFamily: fonts.display, color: '#1C1006', textAlign: 'center', textShadowColor: 'rgba(255,214,150,0.4)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 0.5 },
  small: { fontFamily: fonts.text },
  thanks: { fontFamily: fonts.text },
});
