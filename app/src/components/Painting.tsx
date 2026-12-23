import { t } from '../i18n';
import { useIsFocused } from '@react-navigation/native';
import { Image } from 'expo-image';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

const ATHENS = require('../../assets/museum/school-of-athens.jpg') as number;

/** What the camera looks at (as fractions of the picture), how close it is, and how many seconds it takes to get there. */
type Shot = { x: number; y: number; zoom: number; seconds: number };
const WHOLE = { x: 0.5, y: 0.5, zoom: 1 };
const SHOTS: Shot[] = [
  { x: 0.447, y: 0.47, zoom: 2.6, seconds: 0 }, // Plato and Aristotle
  { x: 0.447, y: 0.42, zoom: 2.2, seconds: 6 },
  { ...WHOLE, seconds: 10 },
  { ...WHOLE, seconds: 3 },
  { x: 0.17, y: 0.72, zoom: 2.1, seconds: 9 }, // Pythagoras, writing
  { x: 0.46, y: 0.7, zoom: 2.1, seconds: 8 }, // Heraclitus and Diogenes on the steps
  { x: 0.83, y: 0.7, zoom: 2.1, seconds: 9 }, // Euclid and his students
  { ...WHOLE, seconds: 10 },
];

/** Raphael’s The School of Athens as a slow film: once through, then it rests on the whole painting. A tap stops it, or plays it again. */
export function Painting({ style }: { style: ViewStyle & { width: number; height: number } }) {
  const { width, height } = style;
  const still = useReducedMotion();
  const here = useIsFocused();
  const x = useSharedValue(WHOLE.x);
  const y = useSharedValue(WHOLE.y);
  const zoom = useSharedValue(WHOLE.zoom);
  const [running, setRunning] = useState(!still);

  const rest = useCallback(() => {
    for (const [value, at] of [[x, WHOLE.x], [y, WHOLE.y], [zoom, WHOLE.zoom]] as const) value.value = withTiming(at, { duration: 600 });
  }, [x, y, zoom]);
  useEffect(() => {
    if (!running || !here) return;
    const follow = (key: 'x' | 'y' | 'zoom') =>
      withSequence(...SHOTS.map((shot) => withTiming(shot[key], { duration: shot.seconds * 1000, easing: Easing.inOut(Easing.sin) })));
    x.value = follow('x');
    y.value = follow('y');
    zoom.value = follow('zoom');
    const end = setTimeout(() => setRunning(false), SHOTS.reduce((sum, { seconds }) => sum + seconds, 0) * 1000);
    return () => {
      clearTimeout(end);
      for (const value of [x, y, zoom]) cancelAnimation(value);
      rest();
    };
  }, [running, here, rest, x, y, zoom]);

  const camera = useAnimatedStyle(() => {
    // Never past the edge of the painting
    const slack = (zoom.value - 1) / 2;
    const shift = (at: number) => Math.max(-slack, Math.min(slack, (0.5 - at) * zoom.value));
    return { transform: [{ translateX: shift(x.value) * width }, { translateY: shift(y.value) * height }, { scale: zoom.value }] };
  });
  return (
    <Pressable
      disabled={still}
      accessibilityRole={still ? 'image' : 'button'}
      accessibilityLabel={[t('Raphael’s The School of Athens on the screen'), !still && (running ? t('Stop the film') : t('Play the film'))].filter(Boolean).join('. ')}
      onPress={() => setRunning(!running)}
      style={[style, { overflow: 'hidden' }]}>
      <Animated.View style={[StyleSheet.absoluteFill, camera]}>
        <Image source={ATHENS} accessible={false} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </Pressable>
  );
}
