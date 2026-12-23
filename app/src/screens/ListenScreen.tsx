import { useFocusEffect, type StaticScreenProps } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LENGTHS } from '../audio/lengths';
import { useNarrator } from '../audio/NarratorProvider';
import { Artwork } from '../components/Artwork';
import { FollowedPage } from '../components/FollowedPage';
import { Icon } from '../components/Icon';
import { MissingIdea } from '../components/NotHere';
import { BackButton, Go, PlanButton, Small, Stage, Title, TopBar } from '../components/ui';
import { useWalk } from '../content/useWalk';
import { tick } from '../haptics';
import { useNav, type Routes } from '../navigation/routes';
import { useProgress } from '../progress/ProgressProvider';
import { colors, fonts, useStage } from '../theme';

/** A breath, with a chime in it, between one idea and the next. */
const BREATH = 1800;
const AWAKE = 'audio-guide';

/** The audio guide, hands-free: reads one idea after another until the list ends. */
export function ListenScreen({ route }: StaticScreenProps<Routes['Listen']>) {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { height } = useStage();
  const { id } = route.params;
  const { ids, at, card, book, loading, offline, walk } = useWalk(id, route.params.walk);
  const { markRead, settings, toggleSetting } = useProgress();
  const { line, silent, play, pause, changeSpeed, goDeeper, chime } = useNarrator();
  /** What the listener asked for. It stays true in the breath between two ideas. */
  const [on, setOn] = useState(true);
  const [ended, setEnded] = useState(false);
  const breath = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const next = ids[at + 1];

  const step = (to: string | undefined) => {
    if (!to) return;
    tick();
    clearTimeout(breath.current);
    pause();
    setEnded(false);
    nav.setParams({ id: to });
  };

  const finished = () => {
    if (!card) return;
    markRead(card.id);
    if (!next) {
      setOn(false);
      setEnded(true);
      return;
    }
    chime();
    breath.current = setTimeout(() => nav.setParams({ id: next }), BREATH);
  };
  const latest = useRef(finished);
  useEffect(() => {
    latest.current = finished;
  });

  useEffect(() => {
    if (on && card && book) play(card, book, settings.deeper, () => latest.current());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `play` and the settings change along the way, which must not start the idea again
  }, [on, card, book]);

  // Leaving the room switches the guide off
  useFocusEffect(
    useCallback(
      () => () => {
        clearTimeout(breath.current);
        setOn(false);
        pause();
      },
      [pause],
    ),
  );

  useEffect(() => {
    if (!on || Platform.OS === 'web') return;
    activateKeepAwakeAsync(AWAKE).catch(() => {});
    return () => void deactivateKeepAwake(AWAKE).catch(() => {});
  }, [on]);

  const stuck = !!card && silent === card.id;
  useEffect(() => {
    if (stuck) setOn(false);
  }, [stuck]);

  if (!card || !book) {
    if (!loading) return <MissingIdea offline={offline} />;
    return (
      <Stage style={{ justifyContent: 'center', padding: 28 }}>
        <TopBar>
          <BackButton />
        </TopBar>
      </Stage>
    );
  }

  const toggle = () => {
    if (on) {
      clearTimeout(breath.current);
      pause();
    }
    setEnded(false);
    setOn(!on);
  };
  const where = walk === 'today' ? `Idea ${at + 1} of today’s ${ids.length}` : `Idea ${at + 1} of ${ids.length}`;

  return (
    <Stage>
      <Animated.View key={card.id} entering={FadeIn.duration(700)} style={{ flex: 1 }}>
        <FollowedPage
          card={card}
          at={line?.id === card.id ? line.at : undefined}
          on={on}
          top={
            <View>
              <View style={{ height: Math.max(220, height * 0.36) }}>
                <Artwork book={book} style={StyleSheet.absoluteFill} />
                <LinearGradient
                  colors={['rgba(8,5,4,0.3)', 'rgba(8,5,4,0)', 'rgba(8,5,4,0)', colors.night]}
                  locations={[0, 0.22, 0.45, 0.99]}
                  style={StyleSheet.absoluteFill}
                />
              </View>
              <View style={styles.head}>
                <Title style={styles.headline}>{card.headline}</Title>
                <Small>
                  {book.author}, {book.shortTitle}
                </Small>
                <Small style={{ color: colors.amber }}>{where}</Small>
              </View>
            </View>
          }
        />
      </Animated.View>
      <View style={[styles.panel, { paddingBottom: insets.bottom + 10 }]}>
        <View style={styles.controls}>
          <Pressable accessibilityRole="button" accessibilityLabel="Previous idea" disabled={at <= 0} onPress={() => step(ids[at - 1])} style={[styles.side, at <= 0 && styles.faint]}>
            <Icon name="back" size={34} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={on ? 'Pause' : 'Play'} onPress={toggle} style={styles.main}>
            <Icon name={on ? 'pause' : 'play'} size={34} color={colors.amber} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Next idea" disabled={!next} onPress={() => step(next)} style={[styles.side, !next && styles.faint]}>
            <Icon name="next" size={34} />
          </Pressable>
        </View>
        {stuck && <Small style={styles.note}>The voice didn’t start. Tap play to try again, or check that your device has an English voice.</Small>}
        {ended && <Small style={styles.note}>{walk === 'today' ? 'Those were today’s three ideas.' : 'That was the last one.'}</Small>}
        <View accessibilityRole="radiogroup" accessibilityLabel="How much to read" style={styles.lengths}>
          {LENGTHS.map(({ deeper, label, hint }) => {
            const chosen = settings.deeper === deeper;
            return (
              <Pressable
                key={label}
                accessibilityRole="radio"
                aria-checked={chosen}
                accessibilityLabel={`${label}: ${hint}`}
                onPress={() => {
                  if (chosen) return;
                  tick();
                  toggleSetting('deeper');
                  goDeeper(deeper);
                }}
                style={[styles.length, chosen && styles.chosen]}
              >
                <Text style={[styles.speedText, chosen && { color: colors.amber }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.ends}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Speed ${settings.speed}. Change it`} onPress={changeSpeed} hitSlop={8} style={styles.speed}>
            <Text style={styles.speedText}>{settings.speed}x</Text>
          </Pressable>
          {ended && walk === 'today' ? (
            <Go label="To the quiz" onPress={() => nav.navigate('Quiz')} />
          ) : (
            <Go quiet label="Open idea" onPress={() => nav.navigate('Idea', { id, walk }, { pop: true })} />
          )}
        </View>
      </View>
      <TopBar>
        <BackButton dark />
        <PlanButton />
      </TopBar>
    </Stage>
  );
}

const styles = StyleSheet.create({
  head: { marginTop: -56, paddingHorizontal: 28 },
  headline: { fontSize: 38, lineHeight: 40, marginBottom: 12 },
  panel: { paddingHorizontal: 28, borderTopWidth: 1, borderTopColor: colors.line },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 34, marginVertical: 12 },
  main: { width: 68, height: 68, borderRadius: 34, borderWidth: 1, borderColor: colors.amber, alignItems: 'center', justifyContent: 'center' },
  side: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  faint: { opacity: 0.3 },
  note: { textAlign: 'center', marginBottom: 12 },
  lengths: { flexDirection: 'row', gap: 10 },
  length: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line },
  chosen: { borderColor: colors.amber },
  ends: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  speed: { minWidth: 44, minHeight: 44, justifyContent: 'center' },
  speedText: { fontFamily: fonts.text, fontSize: 17, color: colors.ivory },
});
