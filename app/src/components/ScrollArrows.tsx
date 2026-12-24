import { useMemo, useRef, useState, type ReactElement } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { t } from '../i18n';
import { useStage } from '../theme';
import { Icon } from './Icon';

/** How much must be out of sight before an arrow is worth showing. */
const HIDDEN = 32;
/** The part of the screen one tap moves, so the last lines stay in view. */
const STEP = 0.8;
/** While a tap's own movement may still be running, the next tap adds to it. */
const GLIDE = 600;
const TALL = 44;
const GAP = 4;
/** Fits in the side margin of every page. */
const SLIM = 22;

/** A ScrollView has the first, a FlatList the second. */
type Page = { scrollTo?: (to: { y: number; animated: boolean }) => void; scrollToOffset?: (to: { offset: number; animated: boolean }) => void };
type Ways = { up: boolean; down: boolean };

/**
 * Faint arrows in the margin of a page that scrolls: down while there is more below, up once some of it is above.
 * Spread `watch` on the ScrollView or FlatList, and put `arrows` after it. They stay below `from`, such as the foot of a film.
 */
export function useScrollArrows(onTap?: () => void, from = 0) {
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
    const arrows: ReactElement = <Arrows tell={tell} go={go} look={look} from={from} />;
    return { page, watch, arrows };
  }, [from]);
}

/** Holds its own state, so the page isn't drawn again when an arrow comes or goes. */
function Arrows({ tell, go, look, from }: { tell: { current: ((ways: Ways) => void) | undefined }; go: (way: 1 | -1) => void; look: () => void; from: number }) {
  const { height } = useStage();
  const [ways, setWays] = useState<Ways>({ up: false, down: false });
  tell.current = (now) => setWays((was) => (was.up === now.up && was.down === now.down ? was : now));
  // Just above the testers' note tab, on pages of any length
  const foot = height * 0.6 - 8;
  const tall = Math.min(TALL, (foot - from - GAP) / 2);
  return (
    <View pointerEvents="box-none" onLayout={look} style={[styles.rail, { top: foot - 2 * tall - GAP }]}>
      <Arrow way="up" tall={tall} shown={ways.up} onPress={() => go(-1)} />
      <Arrow way="down" tall={tall} shown={ways.down} onPress={() => go(1)} />
    </View>
  );
}

function Arrow({ way, tall, shown, onPress }: { way: 'up' | 'down'; tall: number; shown: boolean; onPress: () => void }) {
  if (!shown) return <View pointerEvents="none" style={[styles.arrow, { height: tall }]} />;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={way === 'up' ? t('Scroll up') : t('Scroll down')} onPress={onPress} hitSlop={{ left: 12 }} style={({ pressed }) => [styles.arrow, { height: tall }, styles.shown, pressed && { opacity: 1 }]}>
      <Icon name={way} size={20} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rail: { position: 'absolute', right: 0, gap: GAP },
  arrow: { width: SLIM, alignItems: 'center', justifyContent: 'center' },
  shown: { opacity: 0.75, borderTopLeftRadius: 10, borderBottomLeftRadius: 10, backgroundColor: 'rgba(8,5,4,0.4)' },
});
