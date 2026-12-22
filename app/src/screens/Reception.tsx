import { useFocusEffect } from '@react-navigation/native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Go, Small, Stage } from '../components/ui';
import { useNav } from '../navigation/routes';
import { useStage } from '../theme';
import { useOpenTour } from '../today/useOpenTour';

/** Height of the picture divided by its width. Places in it are fractions of its width too. */
const PICTURE = 2.3;
const DOOR = { width: 0.395, top: 0.41, height: 0.965 };
const DOORS = { today: 0.06, topics: 0.545 };
const WALK = 520;

/** Where every visit starts: two doors, and the desk with the way to everything else. */
export function ReceptionScreen() {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { width, height } = useStage();
  const still = useReducedMotion();
  const tour = useOpenTour();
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
    transformOrigin: [towards.value * width, 1.02 * width, 0],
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

  return (
    <Stage style={{ backgroundColor: '#0d0806' }}>
      <ScrollView bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={{ height: Math.max(height, width * 1.8) }} style={styles.scroll}>
        <Animated.View style={[{ width, height: width * PICTURE }, walk]}>
          <Image
            source={require('../../assets/museum/reception.jpg')}
            accessibilityLabel="The reception of the Museum of Human Ideas, with two open doors behind the desk"
            style={StyleSheet.absoluteFill}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Today’s special, ${tour.seen ? `${tour.seen} of 3 works seen` : '3 works'}`}
            onPress={today}
            style={place(DOORS.today, DOOR.top, DOOR.width, DOOR.height)}
          />
          <Pressable accessibilityRole="button" accessibilityLabel="Topic rooms" onPress={topics} style={place(DOORS.topics, DOOR.top, DOOR.width, DOOR.height)} />
          <Pressable accessibilityRole="button" accessibilityLabel="Visitors’ book" onPress={() => nav.navigate('Book')} style={place(0.05, 1.49, 0.44, 0.2)} />
          <Pressable accessibilityLabel="Bell: ask at the front desk" onPress={() => nav.navigate('Desk')} style={place(0.53, 1.52, 0.14, 0.15)} />
          <Pressable accessibilityLabel="Printed floor plans" onPress={() => nav.navigate('Plan')} style={place(0.68, 1.56, 0.14, 0.14)} />
        </Animated.View>
      </ScrollView>
      <LinearGradient
        pointerEvents="box-none"
        colors={['rgba(13,8,6,0)', 'rgba(13,8,6,0.86)', '#0d0806']}
        locations={[0, 0.5, 1]}
        style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}
      >
        {stuck && <Small style={styles.stuck}>Today’s works need a connection. Try again when you’re online.</Small>}
        <View style={styles.links}>
          <Go quiet label="Floor plan" style={styles.link} onPress={() => nav.navigate('Plan')} />
          <Go quiet label="Your collection" style={styles.link} onPress={() => nav.navigate('Collection')} />
          <Go quiet label="Front desk" style={styles.link} onPress={() => nav.navigate('Desk')} />
        </View>
      </LinearGradient>
    </Stage>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 34, paddingHorizontal: 24 },
  links: { flexDirection: 'row', justifyContent: 'space-between' },
  link: { fontSize: 16.5 },
  stuck: { textAlign: 'center', marginBottom: 4 },
});
