import { useFocusEffect } from '@react-navigation/native';
import { sign } from '../i18n/signs.ts';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '../components/Icon';
import { useScrollArrows } from '../components/ScrollArrows';
import { BackButton, Go, Small, Stage, TopBar } from '../components/ui';
import { Week } from '../components/Week';
import { useLibrary } from '../content/LibraryProvider';
import { plural, t } from '../i18n';
import { useNav } from '../navigation/routes';
import { useProgress } from '../progress/ProgressProvider';
import { colors, fonts, sheet, useStage } from '../theme';
import { useOpenTour } from '../today/useOpenTour';

/** Height of the picture divided by its width. Places in it are fractions of its width too. */
const PICTURE = 2.3;
const DOOR = { width: 0.28, top: 0.43, height: 0.7 };
const DOORS = { today: 0, topics: 0.36, hall: 0.72 };
/** On short screens the ceiling goes first. */
const CEILING = 0.1;
/** The front of the desk, with a line for each thing it offers. */
const PANEL = { top: 1.545, height: 0.395, line: 0.087 };
const DESK_FOOT = 2.1;
const WALK = 520;

/** Where every visit starts: the desk with the reader's own page of the visitors' book, and three doors behind it. */
export function ReceptionScreen() {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { width, height } = useStage();
  const { watch, arrows } = useScrollArrows();
  const still = useReducedMotion();
  const tour = useOpenTour();
  const { streak, read } = useProgress();
  const { features } = useLibrary();
  const [stuck, setStuck] = useState(false);
  const walking = useRef(false);
  const steps = useSharedValue(0);
  const towards = useSharedValue(0.5);

  // Back at the desk, facing the doors again
  useFocusEffect(
    useCallback(() => {
      walking.current = false;
      steps.value = 0;
    }, [steps]),
  );

  const walk = useAnimatedStyle(() => ({
    // Growing around the middle of the doorway looks like stepping up to it
    transformOrigin: [towards.value * width, 0.86 * width, 0],
    transform: [{ translateX: steps.value * (0.5 - towards.value) * width }, { scale: 1 + steps.value * 1.5 }],
    opacity: 1 - steps.value * 0.5,
  }));
  const enter = (left: number, then: () => void) => {
    if (still) return then();
    towards.value = left + DOOR.width / 2;
    steps.value = withTiming(1, { duration: WALK, easing: Easing.in(Easing.quad) });
    setTimeout(then, WALK - 60);
  };

  const today = async () => {
    if (walking.current) return;
    walking.current = true;
    const id = await tour.find().catch(() => undefined);
    setStuck(!id);
    if (id) enter(DOORS.today, () => tour.open(id));
    else walking.current = false;
  };
  const listen = async () => {
    const id = await tour.find().catch(() => undefined);
    setStuck(!id);
    if (id) nav.navigate('Listen', { id, walk: 'today' });
  };
  const topics = () => {
    if (walking.current) return;
    walking.current = true;
    enter(DOORS.topics, () => nav.navigate('Topics'));
  };
  const hall = () => {
    if (walking.current) return;
    walking.current = true;
    enter(DOORS.hall, () => nav.navigate('Hall'));
  };

  const place = (left: number, top: number, w: number, h: number) => ({
    position: 'absolute' as const,
    left: left * width,
    top: top * width,
    width: w * width,
    height: h * width,
  });

  const lines = [
    features.guide && { label: t('AI guide'), hint: t('AI guide: ask a question'), open: () => nav.navigate('Guide') },
    (features.match || features.contributors) && { label: t('My content'), hint: t('My content: analyze a text of your own, or contribute to the museum'), open: () => nav.navigate('MyContent') },
  ].filter((line) => !!line);

  const lift = Math.max(0, Math.min(CEILING * width, DESK_FOOT * width - height));
  const visits = streak ? plural(streak, '{n} day', '{n} days in a row') : t('No visits yet');
  const ideas = plural(read.length, '{n} idea read', '{n} ideas read');

  const links = [
    [t('Floor\nplan'), () => nav.navigate('Plan')],
    [t('Audio\nguide'), listen],
    [t('Private\ncollection'), () => nav.navigate('Collection')],
    [t('Settings'), () => nav.navigate('Desk')],
  ] as const;
  // Some languages have longer words: on a narrow phone they are set a little smaller, so the four never touch
  const letters = links.reduce((sum, [label]) => sum + Math.max(...label.split('\n').map((line) => line.length)), 0);
  const linkSize = Math.min(15, (width - 76) / (letters * 0.5));

  return (
    <Stage style={{ backgroundColor: '#0d0806' }}>
      <ScrollView {...watch} bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={{ height: Math.max(height, DESK_FOOT * width - lift), overflow: 'hidden' }} style={styles.scroll}>
        <Animated.View style={[{ width, height: width * PICTURE, marginTop: -lift }, walk]}>
          <Image
            source={sign('reception')}
            accessibilityLabel={t('The reception of the Museum of Human Ideas: a vaulted stone hall full of daylight, with three open arches behind the desk')}
            style={StyleSheet.absoluteFill}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t('Today’s Special')}, ${tour.seen ? t('{seen} of 3 ideas seen', { seen: tour.seen }) : t('3 ideas')}`}
            onPress={today}
            style={place(DOORS.today, DOOR.top, DOOR.width, DOOR.height)}
          />
          <Pressable accessibilityRole="button" accessibilityLabel={t('Topic Rooms')} onPress={topics} style={place(DOORS.topics, DOOR.top, DOOR.width, DOOR.height)} />
          {features.hall && (
            <Pressable accessibilityRole="button" accessibilityLabel={t('Lecture Hall: talks and debates')} onPress={hall} style={place(DOORS.hall, DOOR.top, DOOR.width, DOOR.height)} />
          )}
          <Pressable accessibilityRole="button" accessibilityLabel={`${t('Visitors’ Book')}: ${visits}, ${ideas}`} onPress={() => nav.navigate('Book')} style={place(0.23, 1.12, 0.51, 0.3)}>
            <View style={[styles.page, { left: 0.035 * width, width: 0.215 * width }]}>
              {streak ? (
                <>
                  <Text style={styles.tally}>{streak}</Text>
                  <Text style={styles.hand}>{plural(streak, 'day', 'days in a row')}</Text>
                </>
              ) : (
                <Text style={styles.hand}>{t('Welcome')}</Text>
              )}
            </View>
            <View style={[styles.page, { left: 0.262 * width, width: 0.225 * width }]}>
              <Text style={styles.tally}>{read.length}</Text>
              <Text style={styles.hand}>{plural(read.length, 'idea read', 'ideas read')}</Text>
            </View>
          </Pressable>
          {lines.map(({ label, hint, open }, i) => (
            <Pressable key={label} accessibilityRole="button" accessibilityLabel={hint} onPress={open} style={[place(0.18, PANEL.top + i * PANEL.line, 0.645, PANEL.line), styles.line]}>
              <Text numberOfLines={1} style={[styles.panelTitle, { fontSize: Math.min(24, width * 0.06) }]}>{label}</Text>
              <Icon name="next" size={20} />
            </Pressable>
          ))}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Open the visitors’ book')}
            onPress={() => nav.navigate('Book')}
            style={[place(0.18, PANEL.top + lines.length * PANEL.line, 0.645, PANEL.height - lines.length * PANEL.line), styles.panel]}
          >
            <View style={styles.line}>
              <Text numberOfLines={1} style={[styles.panelTitle, { fontSize: Math.min(24, width * 0.06) }]}>{t('Visitors’ Book')}</Text>
              <Icon name="next" size={20} />
            </View>
            <Week tone="wood" />
          </Pressable>
          <Pressable accessibilityLabel={t('Bell: ask the AI guide')} onPress={() => nav.navigate(features.guide ? 'Guide' : 'Desk')} style={place(0.09, 1.31, 0.13, 0.13)} />
          <Pressable accessibilityLabel={t('Printed floor plans')} onPress={() => nav.navigate('Plan')} style={place(0.77, 1.34, 0.15, 0.12)} />
        </Animated.View>
      </ScrollView>
      {arrows}
      <TopBar>
        <BackButton dark label={t('Leave the museum')} onPress={() => nav.navigate('Entrance', undefined, { pop: true })} />
      </TopBar>
      <LinearGradient
        pointerEvents="box-none"
        colors={['rgba(13,8,6,0)', 'rgba(13,8,6,0.97)', '#0d0806']}
        locations={[0, 0.38, 1]}
        style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}
      >
        {stuck && <Small style={styles.stuck}>{t('Today’s ideas need a connection. Try again when you’re online.')}</Small>}
        <View style={styles.links}>
          {links.map(([label, open]) => (
            <Go key={label} quiet label={label} style={[styles.link, { fontSize: linkSize }]} onPress={open} />
          ))}
        </View>
      </LinearGradient>
    </Stage>
  );
}

const styles = sheet(() => ({
  scroll: { flex: 1 },
  page: { position: 'absolute', top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  tally: { fontFamily: fonts.display, fontSize: 38, lineHeight: 42, color: colors.stamp },
  hand: { fontFamily: fonts.hand, fontSize: 10.5, lineHeight: 24, color: colors.penInk },
  panel: { justifyContent: 'center', gap: 3 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  panelTitle: { fontFamily: fonts.display, fontSize: 24, lineHeight: 32, color: colors.ivory },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 34, paddingHorizontal: 20 },
  links: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  link: { fontSize: 15, lineHeight: 18, textAlign: 'center' },
  stuck: { textAlign: 'center', marginBottom: 4 },
}));
