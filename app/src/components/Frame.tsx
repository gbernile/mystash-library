import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

const pieces = {
  tl: require('../../assets/museum/frame-tl.png') as number,
  tc: require('../../assets/museum/frame-tc.png') as number,
  tr: require('../../assets/museum/frame-tr.png') as number,
  cl: require('../../assets/museum/frame-cl.png') as number,
  cr: require('../../assets/museum/frame-cr.png') as number,
  bl: require('../../assets/museum/frame-bl.png') as number,
  bc: require('../../assets/museum/frame-bc.png') as number,
  br: require('../../assets/museum/frame-br.png') as number,
};

/** A gilt frame that fits any picture: the corners keep their shape and the sides stretch. */
export function Frame({ width, height, thickness: t, children }: { width: number; height: number; thickness: number; children: ReactNode }) {
  const across = width - 2 * t;
  const down = height - 2 * t;
  const piece = (name: keyof typeof pieces, left: number, top: number, w: number, h: number) => (
    <Image key={name} source={pieces[name]} contentFit="fill" style={{ position: 'absolute', left, top, width: w, height: h }} />
  );
  return (
    <View style={[styles.frame, { width, height }]}>
      <View style={{ position: 'absolute', left: t - 1, top: t - 1, width: across + 2, height: down + 2 }}>{children}</View>
      <LinearGradient
        colors={['rgba(20,8,2,0.5)', 'rgba(255,226,178,0.13)', 'rgba(255,226,178,0)']}
        locations={[0, 0.05, 0.45]}
        style={{ position: 'absolute', left: t, top: t, width: across, height: down }}
      />
      {/* sides overlap the corners by half a pixel so no wall shows through the joins */}
      {piece('tc', t - 0.5, 0, across + 1, t)}
      {piece('bc', t - 0.5, height - t, across + 1, t)}
      {piece('cl', 0, t - 0.5, t, down + 1)}
      {piece('cr', width - t, t - 0.5, t, down + 1)}
      {piece('tl', 0, 0, t, t)}
      {piece('tr', width - t, 0, t, t)}
      {piece('bl', 0, height - t, t, t)}
      {piece('br', width - t, height - t, t, t)}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { boxShadow: '0 12px 22px rgba(0,0,0,0.62), 0 2px 4px rgba(0,0,0,0.6)' },
});
