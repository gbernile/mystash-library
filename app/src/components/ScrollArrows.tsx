import { useMemo, useRef, useState, type ReactElement } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { useStage } from '../theme';
import { Icon } from './Icon';

/** How much must be out of sight before an arrow is worth showing. */
const HIDDEN = 32;
/** The part of the screen one tap moves, so the last lines stay in view. */
const STEP = 0.8;
/** While a tap's own movement may still be running, the next tap adds to it. */
const GLIDE = 600;
const TALL = 44;
/** Fits in the side margin of every page. */
const SLIM = 22;

/** A ScrollView has the first, a FlatList the second. */
type Page = { scrollTo?: (to: { y: number; animated: boolean }) => void; scrollToOffset?: (to: { offset: number; animated: boolean }) => void };
type Ways = { up: boolean; down: boolean };

/**
 * Faint arrows in the margin of a page that scrolls: down while there is more below, up once some of it is above.
 * Spread `watch` on the ScrollView or FlatList, and put `arrows` after it.
 */
export function useScrollArrows(onTap?: () => void) {
  const page = useRef<Page>(null);
  const tell = useRef<(ways: Ways) => void>(undefined);
  const tapped = useRef(onTap);
  tapped.current = onTap;

  return useMemo(() => {
    let y = 0;
    let seen = 0;
    let whole = 0;
    let goal = { y: 0, until: 0 };
    const look = () => tell.current?.({ up: seen > 0 && y > HIDDEN, down: seen > 0 && whole - seen - y > HIDDEN });
    const go = (way: 1 | -1) => {
      tapped.current?.();
      const from = Date.now() < goal.until ? goal.y : y;
      const to = Math.max(0, Math.min(whole - seen, from + way * seen * STEP));
      goal = { y: to, until: Date.now() + GLIDE };
      page.current?.scrollToOffset?.({ offset: to, animated: true });
      page.current?.scrollTo?.({ y: to, animated: true });
    };
    const watch = {
      ref: page as never,
      scrollEventThrottle: 32,
      onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        y = e.nativeEvent.contentOffset.y;
        look();
      },
      onLayout: (e: LayoutChangeEvent) => {
        seen = e.nativeEvent.layout.height;
        look();
      },
      onContentSizeChange: (_: number, height: number) => {
        whole = height;
        look();
      },
    };
    const arrows: ReactElement = <Arrows tell={tell} go={go} look={look} />;
    return { page, watch, arrows };
  }, []);
}

/** Holds its own state, so the page isn't drawn again when an arrow comes or goes. */
function Arrows({ tell, go, look }: { tell: { current: ((ways: Ways) => void) | undefined }; go: (way: 1 | -1) => void; look: () => void }) {
  const { height } = useStage();
  const [ways, setWays] = useState<Ways>({ up: false, down: false });
  tell.current = (now) => setWays((was) => (was.up === now.up && was.down === now.down ? was : now));
  return (
    // Just above the testers' note tab, on pages of any length
    <View pointerEvents="box-none" onLayout={look} style={[styles.rail, { top: height * 0.6 - 2 * TALL - 12 }]}>
      <Arrow way="up" shown={ways.up} onPress={() => go(-1)} />
      <Arrow way="down" shown={ways.down} onPress={() => go(1)} />
    </View>
  );
}

function Arrow({ way, shown, onPress }: { way: 'up' | 'down'; shown: boolean; onPress: () => void }) {
  if (!shown) return <View pointerEvents="none" style={styles.arrow} />;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Scroll ${way}`} onPress={onPress} hitSlop={{ left: 12 }} style={({ pressed }) => [styles.arrow, styles.shown, pressed && { opacity: 1 }]}>
      <Icon name={way} size={20} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rail: { position: 'absolute', right: 0, gap: 4 },
  arrow: { width: SLIM, height: TALL, alignItems: 'center', justifyContent: 'center' },
  shown: { opacity: 0.75, borderTopLeftRadius: 10, borderBottomLeftRadius: 10, backgroundColor: 'rgba(8,5,4,0.4)' },
});
