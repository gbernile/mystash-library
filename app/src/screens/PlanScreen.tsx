import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Go, Stage, Title } from '../components/ui';
import { useLibrary } from '../content/LibraryProvider';
import { useNav } from '../navigation/routes';
import { today } from '../progress/days';
import { useProgress } from '../progress/ProgressProvider';
import { ROOMS } from '../rooms';
import { colors, fonts, useStage } from '../theme';
import { useTour } from '../today/useTour';

/** Doorways between rooms, on the 348 x 560 plan. */
const DOORS: [number, number, number, number][] = [
  [167, 74, 14, 36], [69, 177, 36, 14], [243, 177, 36, 14], [123, 250, 14, 36], [211, 250, 14, 36],
  [47, 341, 36, 14], [156, 341, 36, 14], [265, 341, 36, 14], [123, 412, 14, 36], [211, 412, 14, 36],
];

export function PlanScreen() {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { width, height } = useStage();
  const { rooms } = useLibrary();
  const { readPerBook, readIds, tour } = useProgress();
  const startTour = useTour();
  const [stuck, setStuck] = useState(false);

  const scale = Math.min((width - 40) / 348, (height - insets.top - insets.bottom - 190) / 560);
  const box = (x: number, y: number, w: number, h: number) => ({
    position: 'absolute' as const,
    left: x * scale,
    top: y * scale,
    width: w * scale,
    height: h * scale,
  });

  const seenToday = tour?.day === today() ? tour.ids.filter((id) => readIds.has(id)).length : 0;
  const openTour = async () => {
    const ids = await startTour();
    const id = ids.find((x) => !readIds.has(x)) ?? ids[0];
    setStuck(!id);
    if (id) nav.navigate('Idea', { id, walk: 'today' });
  };

  return (
    <Stage style={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 14, paddingHorizontal: 20 }}>
      <Title style={{ paddingHorizontal: 8 }}>Floor plan</Title>
      <View style={styles.middle}>
        <View style={{ width: 348 * scale, height: 560 * scale }}>
          <View style={[box(0, 0, 348, 512), styles.walls]} />
          <View style={[box(130, 511, 88, 49), styles.walls]} />
          {Object.entries(ROOMS).map(([name, look]) => {
            const books = rooms.get(name) ?? [];
            const seen = books.filter((b) => readPerBook.get(b.id)).length;
            const [x, y, w, h] = look.plan;
            return (
              <Pressable
                key={name}
                accessibilityRole="button"
                accessibilityLabel={`${name}, ${seen} of ${books.length} books visited`}
                onPress={() => nav.navigate('Room', { room: name })}
                style={[box(x, y, w, h), styles.room]}
              >
                <Image
                  source={look.wallpaper}
                  contentFit="cover"
                  style={[StyleSheet.absoluteFill, { opacity: 0.55 + 0.45 * (books.length ? seen / books.length : 0) }]}
                />
                <Text style={[styles.name, { fontSize: (w < 80 ? 21 : 24) * scale, lineHeight: 28 * scale }]}>{name}</Text>
                <Text style={[styles.count, { fontSize: 13 * scale, lineHeight: 18 * scale }]}>
                  {seen ? `${seen} of ${books.length} seen` : `${books.length} books`}
                </Text>
              </Pressable>
            );
          })}
          {DOORS.map((d, i) => (
            <View key={i} style={[box(...d), styles.hall]} />
          ))}
          <Pressable accessibilityRole="button" accessibilityLabel="Today, three works" onPress={openTour} style={[box(137, 355, 74, 205), styles.room, styles.hall]}>
            <Text style={[styles.name, { fontSize: 25 * scale, lineHeight: 28 * scale, color: colors.amber }]}>Today</Text>
            <Text style={[styles.count, { fontSize: 13 * scale, lineHeight: 18 * scale }]}>
              {stuck ? 'Try again when you’re online' : seenToday ? `${seenToday} of 3 seen` : '3 works'}
            </Text>
          </Pressable>
        </View>
      </View>
      <View style={styles.two}>
        <Go quiet label="Your collection" onPress={() => nav.navigate('Collection')} />
        <Go quiet label="Reception" onPress={() => nav.navigate('Reception')} />
      </View>
    </Stage>
  );
}

const styles = StyleSheet.create({
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  walls: { backgroundColor: colors.ivory },
  room: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#120a06', overflow: 'hidden' },
  hall: { backgroundColor: '#1A110C' },
  name: { fontFamily: fonts.display, color: colors.ivory, textAlign: 'center' },
  count: { fontFamily: fonts.text, color: '#E3D6C5', textAlign: 'center' },
  two: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8 },
});
