import { useFocusEffect } from '@react-navigation/native';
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
import { useNav } from '../navigation/routes';
import { useProgress } from '../progress/ProgressProvider';
import { colors, fonts, useStage } from '../theme';
import { useOpenTour } from '../today/useOpenTour';

/** Height of the picture divided by its width. Places in it are fractions of its width too. */
const PICTURE = 2.3;
const DOOR = { width: 0.3, top: 0.39, height: 0.86 };
const DOORS = { today: 0, topics: 0.7 };
/** On short screens the ceiling goes first. */
const CEILING = 0.1;
const DESK_FOOT = 2.1;
const WALK = 520;

/** Where every visit starts: the desk with the reader's own page of the visitors' book, and a door on either side. */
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

  // Back at the desk, facing both doors again
  useFocusEffect(
    useCallback(() => {
      walking.current = false;
      steps.value = 0;
    }, [steps]),
  );

  const walk = useAnimatedStyle(() => ({
    // Growing around the middle of the doorway looks like stepping up to it
    transformOrigin: [towards.value * width, 0.95 * width, 0],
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

  const place = (left: number, top: number, w: number, h: number) => ({
    position: 'absolute' as const,
    left: left * width,
    top: top * width,
    width: w * width,
    height: h * width,
  });

  const lift = Math.max(0, Math.min(CEILING * width, DESK_FOOT * width - height));
  const visits = streak ? `${streak} ${streak === 1 ? 'day' : 'days in a row'}` : 'No visits yet';
  const ideas = `${read.length} ${read.length === 1 ? 'idea' : 'ideas'} read`;

  return (
    <Stage style={{ backgroundColor: '#0d0806' }}>
      <ScrollView {...watch} bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={{ height: Math.max(height, DESK_FOOT * width - lift) }} style={styles.scroll}>
        <Animated.View style={[{ width, height: width * PICTURE, marginTop: -lift }, walk]}>
          <Image
            source={require('../../assets/museum/reception.jpg')}
            accessibilityLabel="The reception of the Museum of Human Ideas, with an open door on each side of the desk"
            style={StyleSheet.absoluteFill}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Today’s special, ${tour.seen ? `${tour.seen} of 3 ideas seen` : '3 ideas'}`}
            onPress={today}
            style={place(DOORS.today, DOOR.top, DOOR.width, DOOR.height)}
          />
          <Pressable accessibilityRole="button" accessibilityLabel="Topic rooms" onPress={topics} style={place(DOORS.topics, DOOR.top, DOOR.width, DOOR.height)} />
          <Pressable accessibilityRole="button" accessibilityLabel={`Visitors’ book: ${visits}, ${ideas}`} onPress={() => nav.navigate('Book')} style={place(0.23, 1.12, 0.51, 0.3)}>
            <View style={[styles.page, { left: 0.035 * width, width: 0.215 * width }]}>
              {streak ? (
                <>
                  <Text style={styles.tally}>{streak}</Text>
                  <Text style={styles.hand}>{streak === 1 ? 'day' : 'days in a row'}</Text>
                </>
              ) : (
                <Text style={styles.hand}>Welcome</Text>
              )}
            </View>
            <View style={[styles.page, { left: 0.262 * width, width: 0.225 * width }]}>
              <Text style={styles.tally}>{read.length}</Text>
              <Text style={styles.hand}>{read.length === 1 ? 'idea read' : 'ideas read'}</Text>
            </View>
          </Pressable>
          {features.match && (
            <Pressable accessibilityRole="button" accessibilityLabel="Match my content: find ideas that fit your own text" onPress={() => nav.navigate('Match')} style={[place(0.18, 1.6725, 0.645, 0.105), styles.guide]}>
              <Text numberOfLines={1} style={[styles.panelTitle, { fontSize: Math.min(24, width * 0.06) }]}>Match my content</Text>
              <Icon name="next" size={20} />
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open the visitors’ book"
            onPress={() => nav.navigate('Book')}
            style={[features.match ? place(0.18, 1.7775, 0.645, 0.145) : features.guide || features.hall ? place(0.18, 1.6725, 0.645, 0.25) : place(0.18, 1.595, 0.645, 0.335), styles.panel]}
          >
            {/* With a fourth line on the desk, the open book above and this week's stamps lead there on their own */}
            {!features.match && (
              <View style={styles.panelHead}>
                <Text numberOfLines={1} style={[styles.panelTitle, { fontSize: Math.min(24, width * 0.06) }]}>Visitors’ book</Text>
                <Icon name="next" size={20} />
              </View>
            )}
            <Week tone="wood" />
          </Pressable>
          {features.guide && (
            <Pressable accessibilityRole="button" accessibilityLabel="AI guide: ask a question" onPress={() => nav.navigate('Guide')} style={[place(0.18, 1.5575, features.hall ? 0.27 : 0.645, 0.115), styles.guide]}>
              <Text numberOfLines={1} style={[styles.panelTitle, { fontSize: Math.min(24, width * 0.06) }]}>AI guide</Text>
              <Icon name="next" size={20} />
            </Pressable>
          )}
          {features.hall && (
            <Pressable accessibilityRole="button" accessibilityLabel="Lecture hall: tonight’s talks and a debate" onPress={() => nav.navigate('Hall')} style={[features.guide ? place(0.49, 1.5575, 0.335, 0.115) : place(0.18, 1.5575, 0.645, 0.115), styles.guide]}>
              <Text numberOfLines={1} style={[styles.panelTitle, { fontSize: Math.min(24, width * 0.06) }]}>Lecture hall</Text>
              <Icon name="next" size={Math.min(20, width * 0.05)} />
            </Pressable>
          )}
          <Pressable accessibilityLabel="Bell: ask the AI guide" onPress={() => nav.navigate(features.guide ? 'Guide' : 'Desk')} style={place(0.09, 1.31, 0.13, 0.13)} />
          <Pressable accessibilityLabel="Printed floor plans" onPress={() => nav.navigate('Plan')} style={place(0.77, 1.34, 0.15, 0.12)} />
        </Animated.View>
      </ScrollView>
      {arrows}
      <TopBar>
        <BackButton dark label="Leave the museum" onPress={() => nav.navigate('Entrance', undefined, { pop: true })} />
      </TopBar>
      <LinearGradient
        pointerEvents="box-none"
        colors={['rgba(13,8,6,0)', 'rgba(13,8,6,0.97)', '#0d0806']}
        locations={[0, 0.38, 1]}
        style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}
      >
        {stuck && <Small style={styles.stuck}>Today’s ideas need a connection. Try again when you’re online.</Small>}
        <View style={styles.links}>
          <Go quiet label="Floor plan" style={{ fontSize: Math.min(15, width * 0.0415) }} onPress={() => nav.navigate('Plan')} />
          <Go quiet label="Audio guide" style={{ fontSize: Math.min(15, width * 0.0415) }} onPress={listen} />
          <Go quiet label="Collection" style={{ fontSize: Math.min(15, width * 0.0415) }} onPress={() => nav.navigate('Collection')} />
          <Go quiet label="Settings" style={{ fontSize: Math.min(15, width * 0.0415) }} onPress={() => nav.navigate('Desk')} />
        </View>
      </LinearGradient>
    </Stage>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  page: { position: 'absolute', top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  tally: { fontFamily: fonts.display, fontSize: 38, lineHeight: 42, color: colors.stamp },
  hand: { fontFamily: fonts.hand, fontSize: 10.5, lineHeight: 24, color: colors.penInk },
  panel: { justifyContent: 'center', gap: 6 },
  panelHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  guide: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  panelTitle: { fontFamily: fonts.display, fontSize: 24, lineHeight: 32, color: colors.ivory },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 34, paddingHorizontal: 20 },
  links: { flexDirection: 'row', justifyContent: 'space-between' },
  stuck: { textAlign: 'center', marginBottom: 4 },
});
