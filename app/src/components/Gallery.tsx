import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import type { Book } from '../content/types';
import { tick } from '../haptics';
import { useTopLeft } from '../music/MusicButton';
import { t } from '../i18n';
import { colors, fonts, sheet, useStage } from '../theme';
import { Artwork } from './Artwork';
import { Frame } from './Frame';
import { Icon } from './Icon';
import { BackButton, Small, Title, TopBar } from './ui';

/** `wall` is for a picture that brings its own wall, as each topic does in the hall of topics. */
export type Hung = { key: string; book: Book; title: string; line: string; section?: string; wall?: number };

/** Each wall turns 45 degrees from the last, as if the visitor stood in an eight-sided room. */
const TURN = Math.PI / 4;
/** Height of a wall picture divided by its width (the renders are 700 x 2298). */
const WALL_RATIO = 1.36 / Math.tan(Math.PI / 8);
const EYE_LEVEL = 0.43;

/** Remembers which wall each room was left on, until the app closes. */
const lastWall = new Map<string, number>();

/** Dark corners, so that walls from different rooms can stand side by side. */
const SHADE = ['rgba(8,5,4,0.96)', 'rgba(8,5,4,0)', 'rgba(8,5,4,0)', 'rgba(8,5,4,0.96)'] as const;

type Size = { width: number; height: number; depth: number; side: number };

function useRoomSize(): Size {
  const { width, height } = useStage();
  const depth = Math.max(width * 1.05, (height * 0.57) / 1.3);
  return { width, height, depth, side: 2 * depth * Math.tan(Math.PI / 8) };
}

export function Gallery({
  id,
  wall,
  heading,
  note,
  works,
  onOpen,
  empty,
  footer,
}: {
  id: string;
  wall: number;
  heading: string;
  note?: string;
  works: Hung[];
  onOpen: (work: Hung) => void;
  empty?: { title: string; line: string };
  footer: ReactNode | ((facing?: Hung) => ReactNode);
}) {
  const size = useRoomSize();
  const insets = useSafeAreaInsets();
  const left = useTopLeft();
  const { width: wide } = useStage();
  // The title shrinks to stay whole beside the buttons: longer names, and narrower phones, get smaller letters.
  const fit = Math.max(22, Math.min(36, Math.floor((wide - left - 24) / (Math.max(heading.length, 1) * 0.5))));
  const still = useReducedMotion();
  const last = Math.max(0, works.length - 1);
  const [at, setAt] = useState(() => Math.min(lastWall.get(id) ?? 0, last));
  const position = useSharedValue(at);
  const from = useSharedValue(at);

  const face = (index: number) => {
    const next = Math.max(0, Math.min(last, index));
    lastWall.set(id, next);
    setAt(next);
    position.value = withTiming(next, { duration: still ? 0 : 650, easing: Easing.bezier(0.3, 0.05, 0.15, 1) });
  };

  // Taking down the last picture in the collection leaves the visitor facing a wall that is gone
  useEffect(() => {
    if (at > last) face(last);
  });

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') face(at + 1);
      if (event.key === 'ArrowLeft') face(at - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Letting go of the mouse after a drag also counts as a click on the picture under it
  const turnedAt = useRef(0);
  const settle = (index: number) => {
    turnedAt.current = Date.now();
    if (index !== at) tick();
    face(index);
  };
  const press = (index: number, hung: Hung) => {
    if (Date.now() - turnedAt.current < 300) return;
    if (index === at) onOpen(hung);
    else face(index);
  };

  const pan = usePanGesture({
    activeOffsetX: [-10, 10],
    failOffsetY: [-16, 16],
    onActivate: () => {
      'worklet';
      from.value = position.value;
    },
    onUpdate: (event) => {
      'worklet';
      const next = from.value - (event.translationX / size.width) * 1.1;
      const over = next < 0 ? next : next > last ? next - last : 0;
      position.value = next - over * 0.75;
    },
    onDeactivate: (event) => {
      'worklet';
      const flick = Math.abs(event.velocityX) > 350;
      const far = Math.abs(event.translationX) > size.width * 0.22;
      const step = flick || far ? -Math.sign(event.translationX) : 0;
      scheduleOnRN(settle, Math.round(from.value) + step);
    },
  });

  const work = works[at];
  const sections = [...new Set(works.flatMap((w) => w.section ?? []))];
  // Bare walls on either side of the first and last picture
  const walls = [];
  for (let i = at - 2; i <= at + 2; i++) {
    if (i < -1 || i > works.length) continue;
    const here = works[i];
    walls.push(
      <Wall key={i} index={i} position={position} size={size} image={here?.wall ?? wall}>
        {here?.wall && (
          <LinearGradient
            pointerEvents="none"
            colors={SHADE}
            locations={[0, 0.17, 0.83, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.wall}
          />
        )}
        {here && <Painting work={here} size={size} active={i === at} onPress={() => press(i, here)} />}
      </Wall>,
    );
  }

  return (
    <View style={styles.room}>
      <GestureDetector gesture={pan} touchAction="pan-y">
        <View style={StyleSheet.absoluteFill}>{walls}</View>
      </GestureDetector>

      <LinearGradient
        pointerEvents="box-none"
        colors={['rgba(8,5,4,0.78)', 'rgba(8,5,4,0.45)', 'rgba(8,5,4,0)']}
        locations={[0, 0.6, 1]}
        style={[styles.header, { paddingTop: insets.top + 9, paddingLeft: left }]}
      >
        <Title numberOfLines={1} style={[styles.heading, { fontSize: fit, lineHeight: 46 }]}>
          {heading}
        </Title>
        {note ? <Small style={styles.note}>{note}</Small> : null}
        {sections.length > 1 && <Parts names={sections} here={work?.section} onPress={(name) => face(works.findIndex((w) => w.section === name))} />}
      </LinearGradient>
      <TopBar>
        <BackButton />
      </TopBar>

      {at > 0 && <Arrow side="left" size={size} onPress={() => face(at - 1)} />}
      {at < last && <Arrow side="right" size={size} onPress={() => face(at + 1)} />}

      <LinearGradient
        pointerEvents="box-none"
        colors={['rgba(8,5,4,0)', 'rgba(8,5,4,0.82)', 'rgba(8,5,4,0.94)']}
        locations={[0, 0.42, 1]}
        style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}
      >
        <Pressable accessibilityRole="button" disabled={!work} onPress={() => work && onOpen(work)} style={styles.caption}>
          <Text numberOfLines={2} style={styles.captionTitle}>
            {work?.title ?? empty?.title}
          </Text>
          <Small>{work?.line ?? empty?.line}</Small>
        </Pressable>
        <View style={styles.links}>{typeof footer === 'function' ? footer(work) : footer}</View>
      </LinearGradient>
    </View>
  );
}

/**
 * One wall of the room. Turning around on the spot changes where a flat wall lands on the screen;
 * these five steps reproduce that exactly for a viewer at the centre of the room, using only
 * transforms that phones and browsers both support.
 */
function Wall({ index, position, size, image, children }: { index: number; position: SharedValue<number>; size: Size; image: number; children?: ReactNode }) {
  const { side, depth, width, height } = size;
  const tall = side * WALL_RATIO;
  const turn = useAnimatedStyle(() => {
    const angle = (index - position.value) * TURN;
    const cos = Math.cos(angle);
    // Beyond about 58 degrees a wall is out of sight, and near 90 the sums blow up
    if (cos < 0.53) return { opacity: 0, transform: [{ translateX: 10000 }] };
    return {
      opacity: 1,
      transform: [
        { translateX: depth * Math.tan(angle) },
        { perspective: depth / (cos * cos) },
        { rotateY: `${-angle}rad` },
        { scaleX: 1 / (cos * cos * cos) },
        { scaleY: 1 / cos },
      ],
    };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: (width - side) / 2, top: height * EYE_LEVEL - tall / 2, width: side, height: tall }, turn]}>
      <Image source={image} contentFit="fill" style={styles.wall} />
      {children}
    </Animated.View>
  );
}

function Painting({ work, size, active, onPress }: { work: Hung; size: Size; active: boolean; onPress: () => void }) {
  const { side, depth } = size;
  const thickness = Math.round(depth * 0.045);
  const ratio = work.book.art?.ratio ?? 0.8;
  let width = side * 0.76;
  let height = (width - 2 * thickness) / ratio + 2 * thickness;
  if (height > depth * 0.6) {
    height = depth * 0.6;
    width = (height - 2 * thickness) * ratio + 2 * thickness;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${work.title}, ${work.line}`}
      focusable={active}
      onPress={onPress}
      style={{ position: 'absolute', left: (side - width) / 2, top: (side * WALL_RATIO) / 2 - depth * 0.145 - height / 2 }}
    >
      <Frame width={width} height={height} thickness={thickness}>
        <Artwork book={work.book} size="small" fade={150} style={StyleSheet.absoluteFill} />
      </Frame>
    </Pressable>
  );
}

/** The named parts of a room. They scroll sideways, keeping the one the visitor is in within sight. */
function Parts({ names, here, onPress }: { names: string[]; here?: string; onPress: (name: string) => void }) {
  const row = useRef<ComponentRef<typeof ScrollView>>(null);
  const places = useRef(new Map<string, number>());
  const show = (animated: boolean) => row.current?.scrollTo({ x: Math.max(0, (places.current.get(here ?? '') ?? 0) - 48), animated });
  useEffect(() => show(true));
  return (
    <ScrollView
      ref={row}
      horizontal
      showsHorizontalScrollIndicator={false}
      onContentSizeChange={() => show(false)}
      style={styles.sections}
      contentContainerStyle={styles.sectionRow}
    >
      {names.map((name) => (
        <Pressable
          key={name}
          accessibilityRole="button"
          aria-selected={name === here}
          onLayout={(event) => places.current.set(name, event.nativeEvent.layout.x)}
          onPress={() => onPress(name)}
          style={[styles.section, name === here && styles.sectionHere]}
        >
          <Text style={[styles.sectionText, name === here && { color: colors.amber }]}>{name}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

function Arrow({ side, size, onPress }: { side: 'left' | 'right'; size: Size; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={side === 'left' ? t('Turn left') : t('Turn right')}
      onPress={onPress}
      style={[styles.arrow, { [side]: 8, top: size.height * EYE_LEVEL - size.depth * 0.145 - 26 }]}
    >
      <Icon name={side === 'left' ? 'back' : 'next'} />
    </Pressable>
  );
}

const styles = sheet(() => ({
  room: { flex: 1, overflow: 'hidden', backgroundColor: '#0b0705', userSelect: 'none' },
  // a hair wider than its wall, so neighbours meet without a gap
  wall: { position: 'absolute', left: -0.4, right: -0.4, top: 0, bottom: 0 },
  header: { position: 'absolute', top: 0, left: 0, right: 0, paddingRight: 24, paddingBottom: 46 },
  heading: { fontSize: 36, lineHeight: 46 },
  note: { color: '#E6D6C6', marginTop: 2 },
  // from edge to edge, so a name cut off at the side shows there is more
  sections: { marginLeft: -60, marginRight: -24, marginTop: 6 },
  sectionRow: { gap: 22, paddingHorizontal: 24 },
  section: { minHeight: 44, justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  sectionHere: { borderBottomColor: colors.amber },
  sectionText: { fontFamily: fonts.display, fontSize: 23, lineHeight: 30, color: colors.ivory },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 74, paddingHorizontal: 24 },
  caption: { minHeight: 96 },
  captionTitle: { fontFamily: fonts.display, fontSize: 31, lineHeight: 41, color: colors.ivory, marginBottom: 2 },
  links: { flexDirection: 'row', justifyContent: 'space-between' },
  arrow: {
    position: 'absolute',
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(8,5,4,0.4)',
    zIndex: 2,
  },
}));
