import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Go, Stage, Title } from '../components/ui';
import { useLibrary } from '../content/LibraryProvider';
import { plural, t } from '../i18n';
import { useNav } from '../navigation/routes';
import { useProgress } from '../progress/ProgressProvider';
import { ROOMS } from '../rooms';
import { colors, fonts, sheet, useStage } from '../theme';
import { useOpenTour } from '../today/useOpenTour';

/** The lecture hall is a wing of its own, above the rooms. */
const WING = 96;

/** Doorways between rooms, on the 348 x 560 plan. */
const DOORS: [number, number, number, number][] = [
  [167, 74, 14, 36], [69, 177, 36, 14], [243, 177, 36, 14], [123, 250, 14, 36], [211, 250, 14, 36],
  [47, 341, 36, 14], [156, 341, 36, 14], [265, 341, 36, 14], [123, 412, 14, 36], [211, 412, 14, 36],
];

/** The visitors' wall is an annex beside the entrance. */
const ANNEX_DOOR: typeof DOORS = [[211, 519, 15, 28]];
const HALL_DOORS: typeof DOORS = [[86, 0, 36, 7], [226, 0, 36, 7]];

/** A size at which the longest word of a name fits its room: some languages have longer ones. */
const sizeFor = (name: string, size: number, width: number) => {
  const longest = Math.max(...name.split(/\s+/).map((word) => word.length));
  return Math.min(size, (width - 10) / ((longest > 8 ? 0.42 : 0.36) * longest));
};

export function PlanScreen() {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { width, height } = useStage();
  const { rooms, features, byId, debates, visitorIdeas } = useLibrary();
  const wing = features.hall ? WING : 0;
  const talks = [...byId.values()].filter((book) => book.talk).length;
  const { readPerBook } = useProgress();
  const tour = useOpenTour();
  const inHall = [plural(talks, '{n} talks', '{n} talks'), debates.length > 0 && plural(debates.length, '{n} debates', '{n} debates')].filter(Boolean).join(', ');
  const [stuck, setStuck] = useState(false);

  const scale = Math.min((width - 40) / 348, (height - insets.top - insets.bottom - 190) / (560 + wing));
  const box = (x: number, y: number, w: number, h: number) => ({
    position: 'absolute' as const,
    left: x * scale,
    top: (y + wing) * scale,
    width: w * scale,
    height: h * scale,
  });

  const openTour = async () => {
    const id = await tour.find().catch(() => undefined);
    setStuck(!id);
    if (id) tour.open(id);
  };

  return (
    <Stage style={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 14, paddingHorizontal: 20 }}>
      <Title style={{ paddingHorizontal: 8 }}>{t('Floor plan')}</Title>
      <View style={styles.middle}>
        <View style={{ width: 348 * scale, height: (560 + wing) * scale }}>
          {wing > 0 && <View style={[box(34, 8 - wing, 280, wing), styles.walls, { borderTopLeftRadius: 90 * scale, borderTopRightRadius: 90 * scale }]} />}
          <View style={[box(0, 0, 348, 512), styles.walls]} />
          <View style={[box(130, 511, 88, 49), styles.walls]} />
          {features.contributors && <View style={[box(218, 504, 130, 56), styles.walls]} />}
          {Object.entries(ROOMS).map(([name, look]) => {
            const books = rooms.get(name) ?? [];
            const seen = books.filter((b) => readPerBook.get(b.id)).length;
            const [x, y, w, h] = look.plan;
            return (
              <Pressable
                key={name}
                accessibilityRole="button"
                accessibilityLabel={`${t(name)}, ${plural(books.length, '{seen} of {n} books visited', '{seen} of {n} books visited', { seen })}`}
                onPress={() => nav.navigate('Room', { room: name })}
                style={[box(x, y, w, h), styles.room]}
              >
                <Image
                  source={look.wallpaper}
                  contentFit="cover"
                  style={[StyleSheet.absoluteFill, { opacity: 0.55 + 0.45 * (books.length ? seen / books.length : 0) }]}
                />
                <Text style={[styles.name, { fontSize: sizeFor(t(name), w < 80 ? 21 : 24, w) * scale, lineHeight: 28 * scale }]}>{t(name)}</Text>
                <Text style={[styles.count, { fontSize: 13 * scale, lineHeight: 18 * scale }]}>
                  {seen ? plural(books.length, '{seen} of {n} seen', '{seen} of {n} seen', { seen }) : plural(books.length, '{n} books', '{n} books')}
                </Text>
              </Pressable>
            );
          })}
          {wing > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${t('Lecture Hall')}, ${inHall}`}
              onPress={() => nav.navigate('Hall')}
              style={[box(41, 15 - wing, 266, wing - 15), styles.room, { borderTopLeftRadius: 84 * scale, borderTopRightRadius: 84 * scale }]}
            >
              <Image source={require('../../assets/museum/plan-hall.jpg')} contentFit="cover" style={[StyleSheet.absoluteFill, { opacity: 0.8 }]} />
              <Text style={[styles.name, { fontSize: 24 * scale, lineHeight: 28 * scale }]}>{t('Lecture Hall')}</Text>
              <Text style={[styles.count, { fontSize: 13 * scale, lineHeight: 18 * scale }]}>{inHall}</Text>
            </Pressable>
          )}
          {features.contributors && (
            <Pressable accessibilityRole="button" accessibilityLabel={t('Visitors’ Wall: ideas by visitors')} onPress={() => nav.navigate('Wall')} style={[box(225, 512, 116, 41), styles.room, styles.hall]}>
              <Text style={[styles.name, { fontSize: 19 * scale, lineHeight: 22 * scale }]}>{t('Visitors’ Wall')}</Text>
              {visitorIdeas.length > 0 && (
                <Text style={[styles.count, { fontSize: 12 * scale, lineHeight: 15 * scale }]}>
                  {plural(visitorIdeas.length, '{n} idea', '{n} ideas')}
                </Text>
              )}
            </Pressable>
          )}
          {[...DOORS, ...(wing ? HALL_DOORS : []), ...(features.contributors ? ANNEX_DOOR : [])].map((d, i) => (
            <View key={i} style={[box(...d), styles.hall]} />
          ))}
          <Pressable accessibilityRole="button" accessibilityLabel={t('Today’s Special, three ideas')} onPress={openTour} style={[box(137, 355, 74, 205), styles.room, styles.hall]}>
            <Text style={[styles.name, { fontSize: sizeFor(t('Today’s Special'), 25, 74) * scale, lineHeight: 28 * scale, color: colors.amber }]}>{t('Today’s Special')}</Text>
            <Text style={[styles.count, { fontSize: 13 * scale, lineHeight: 18 * scale }]}>
              {stuck ? t('Try again when you’re online') : tour.seen ? t('{seen} of 3 seen', { seen: tour.seen }) : t('3 ideas')}
            </Text>
          </Pressable>
        </View>
      </View>
      <View style={styles.two}>
        <Go quiet label={t('Private collection')} onPress={() => nav.navigate('Collection')} />
        <Go quiet label={t('Reception')} onPress={() => nav.navigate('Reception', undefined, { pop: true })} />
      </View>
    </Stage>
  );
}

const styles = sheet(() => ({
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  walls: { backgroundColor: colors.ivory },
  room: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#120a06', overflow: 'hidden' },
  hall: { backgroundColor: '#1A110C' },
  name: { fontFamily: fonts.display, color: colors.ivory, textAlign: 'center' },
  count: { fontFamily: fonts.text, color: '#E3D6C5', textAlign: 'center' },
  two: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8 },
}));
