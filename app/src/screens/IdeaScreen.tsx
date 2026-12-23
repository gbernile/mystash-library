import { useFocusEffect, type StaticScreenProps } from '@react-navigation/native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { LENGTHS } from '../audio/lengths';
import { useNarrator } from '../audio/NarratorProvider';
import { Artwork } from '../components/Artwork';
import { AskGuide } from '../components/AskGuide';
import { Deeper, Idea } from '../components/CardText';
import { Icon } from '../components/Icon';
import { MissingIdea } from '../components/NotHere';
import { QuizQuestion } from '../components/QuizQuestion';
import { useScrollArrows } from '../components/ScrollArrows';
import { BackButton, Body, Fold, Go, PlanButton, Small, Stage, Title, TopBar, styles as ui } from '../components/ui';
import { useLibrary } from '../content/LibraryProvider';
import type { Book, Card } from '../content/types';
import { useWalk } from '../content/useWalk';
import { thud, tick } from '../haptics';
import { useNav, type Routes, type Walk } from '../navigation/routes';
import { useProgress } from '../progress/ProgressProvider';
import { useStories } from '../sources/StoriesProvider';
import { colors, fonts, useStage } from '../theme';
import { DebatePane, TalkPane } from './HallScreens';

export function IdeaScreen({ route }: StaticScreenProps<Routes['Idea']>) {
  const nav = useNav();
  const { id } = route.params;
  const { ids, at, card, book, loading, offline, walk } = useWalk(id, route.params.walk);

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

  const go = (step: number) => {
    const next = ids[at + step];
    tick();
    if (next) nav.setParams({ id: next });
    else if (step > 0 && walk === 'today') nav.navigate('Quiz');
  };
  return <Reader key={id} card={card} book={book} walk={walk} at={at} count={ids.length} go={go} />;
}

function Reader({ card, book, walk, at, count, go }: { card: Card; book: Book; walk: Walk; at: number; count: number; go: (step: number) => void }) {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { width, height } = useStage();
  const { markRead, toggleKept, kept, settings } = useProgress();
  const { features } = useLibrary();
  const { line, speaking } = useNarrator();
  const { watch, arrows } = useScrollArrows();
  const lineAt = line?.id === card.id ? line.at : undefined;
  const isKept = kept.some((k) => k.id === card.id);
  const hasPrevious = at > 0;
  const hasNext = at < count - 1 || walk === 'today';

  useEffect(() => markRead(card.id), [card.id, markRead]);

  const slide = useSharedValue(0);
  const pan = usePanGesture({
    activeOffsetX: [-18, 18],
    failOffsetY: [-14, 14],
    onUpdate: (event) => {
      'worklet';
      const blocked = event.translationX > 0 ? !hasPrevious : !hasNext;
      slide.value = event.translationX * (blocked ? 0.15 : 0.6);
    },
    onDeactivate: (event) => {
      'worklet';
      const far = Math.abs(event.translationX) > width * 0.25 || Math.abs(event.velocityX) > 500;
      const step = -Math.sign(event.translationX);
      if (far && (step > 0 ? hasNext : hasPrevious)) scheduleOnRN(go, step);
      slide.value = withTiming(0, { duration: 200 });
    },
  });
  const sliding = useAnimatedStyle(() => ({
    transform: [{ translateX: slide.value }],
    opacity: 1 - Math.min(0.6, Math.abs(slide.value) / width),
  }));

  const where = walk === 'today' ? `Idea ${at + 1} of today’s ${count}` : walk === 'kept' ? `${at + 1} of ${count} kept` : `Idea ${at + 1} of ${count}`;
  const nextLabel = walk === 'today' && at === count - 1 ? 'Finish for today' : 'Next idea';
  const pictureHeight = Math.max(330, height * 0.56);

  return (
    <Stage>
      <GestureDetector gesture={pan} touchAction="pan-y">
        <ScrollView {...watch} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={{ paddingBottom: insets.bottom + 26 }}>
          <View style={{ height: pictureHeight }}>
            <Artwork book={book} style={StyleSheet.absoluteFill} />
            <LinearGradient
              colors={['rgba(8,5,4,0.3)', 'rgba(8,5,4,0)', 'rgba(8,5,4,0)', colors.night]}
              locations={[0, 0.22, 0.45, 0.99]}
              style={StyleSheet.absoluteFill}
            />
          </View>
          <Animated.View style={[styles.idea, sliding]}>
            <Title style={styles.headline}>{card.headline}</Title>
            <Pressable accessibilityRole="button" onPress={() => nav.navigate('Ideas', { bookId: book.id })}>
              <Small>
                {book.author}, {book.shortTitle}
              </Small>
              <Small style={{ color: colors.amber }}>{where}</Small>
            </Pressable>
            <Listen card={card} book={book} walk={walk} />
            <Idea card={card} at={lineAt} />
            <WindowPane card={card} />
            <TalkPane book={book} cardId={card.id} />
            <DebatePane cardId={card.id} />
            <View>
              <Fold title="Go deeper" opened={speaking === card.id && settings.deeper}>
                <Deeper card={card} at={lineAt} />
                {features.fullText && book.fullText ? (
                  <Go label="Read it in the book" onPress={() => nav.navigate('Read', { bookId: book.id, card: card.id })} />
                ) : card.sourceUrl?.startsWith('https://') ? (
                  <Go label="Read the original" onPress={() => Linking.openURL(card.sourceUrl!)} />
                ) : null}
              </Fold>
              {features.guide && (
                <Fold title="Ask the guide">
                  <AskGuide card={card} book={book} />
                </Fold>
              )}
              {card.quiz && (
                <Fold title="Test yourself">
                  <QuizQuestion card={card} />
                </Fold>
              )}
              {book.art && (
                <Fold title="About the picture">
                  <Body delta={-0.5}>
                    {book.art.title}. {book.art.artist}, {book.art.date}. {book.art.source}.
                  </Body>
                </Fold>
              )}
              <View style={styles.ends}>
                {hasPrevious ? <Go quiet label="Previous" onPress={() => go(-1)} /> : <View />}
                {hasNext ? (
                  <Go label={nextLabel} onPress={() => go(1)} />
                ) : (
                  <Go
                    label={walk === 'kept' ? 'Back to your collection' : `Back to ${book.category}`}
                    onPress={() =>
                      walk === 'kept' ? nav.navigate('Collection', undefined, { pop: true }) : nav.navigate('Room', { room: book.category }, { pop: true })
                    }
                  />
                )}
              </View>
            </View>
          </Animated.View>
        </ScrollView>
      </GestureDetector>
      {arrows}
      <TopBar>
        <BackButton dark />
        <View style={styles.tools}>
          <PlanButton />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isKept ? 'Take this idea out of your collection' : 'Keep this idea'}
            aria-selected={isKept}
            onPress={() => {
              thud();
              toggleKept(card.id, card.headline);
            }}
            style={[ui.icon, ui.disc]}
          >
            <Icon name="keep" filled={isKept} color={isKept ? colors.amber : colors.ivory} />
          </Pressable>
        </View>
      </TopBar>
    </Stage>
  );
}

/** Reads this idea aloud, only the short card or "Go deeper" too, or hands over to the audio guide for the whole list. */
function Listen({ card, book, walk }: { card: Card; book: Book; walk: Walk }) {
  const nav = useNav();
  const { settings, toggleSetting } = useProgress();
  const { speaking, silent, play, pause, changeSpeed, goDeeper } = useNarrator();
  const on = speaking === card.id;
  // Turning the page, or leaving, stops the voice. Not when the audio guide has just taken over.
  const mine = useRef(false);
  useFocusEffect(
    useCallback(
      () => () => {
        if (mine.current) pause();
        mine.current = false;
      },
      [pause],
    ),
  );
  const listen = (deeper: boolean) => {
    const same = settings.deeper === deeper;
    if (!same) toggleSetting('deeper');
    mine.current = !(on && same);
    if (on && same) pause();
    else if (on) goDeeper(deeper);
    else play(card, book, deeper);
  };
  const handsFree = () => {
    mine.current = false;
    pause();
    nav.navigate('Listen', { id: card.id, walk });
  };
  return (
    <View>
      <View style={styles.listen}>
        {LENGTHS.map(({ deeper, label, hint }) => {
          const reading = on && settings.deeper === deeper;
          return (
            <Pressable key={label} accessibilityRole="button" accessibilityLabel={reading ? `Pause. ${label}` : `${label}: ${hint}`} onPress={() => listen(deeper)} style={styles.listenButton}>
              <Icon name={reading ? 'pause' : 'sound'} color={colors.amber} />
              <Text style={[styles.listenText, { color: colors.amber }]}>{label}</Text>
            </Pressable>
          );
        })}
        <Pressable accessibilityRole="button" accessibilityLabel={`Speed ${settings.speed}. Change it`} onPress={changeSpeed} style={styles.listenButton}>
          <Text style={styles.listenText}>{settings.speed}x</Text>
        </Pressable>
      </View>
      <Pressable accessibilityRole="button" onPress={handsFree} style={[styles.listenButton, styles.handsFree]}>
        <Text style={styles.listenText}>Hands-free, idea after idea</Text>
        <Icon name="next" size={18} color={colors.soft} />
      </Pressable>
      {silent === card.id && <Small>The voice didn’t start. Check that your device has an English voice.</Small>}
    </View>
  );
}

function WindowPane({ card }: { card: Card }) {
  const nav = useNav();
  const { features } = useLibrary();
  const { ready, windowFor } = useStories();
  const view = windowFor(card);
  if (view.state === 'off' || !ready) return null;
  const open = view.state === 'open';
  // A dark window still leads somewhere: the reader's own AI can look further
  const leads = open || features.guide || features.contributors;
  return (
    <Pressable accessibilityRole={leads ? 'button' : undefined} disabled={!leads} onPress={() => nav.navigate('Window', { id: card.id })} style={styles.pane}>
      <View>
        <Image source={require('../../assets/museum/window.jpg')} contentFit="cover" style={styles.glass} />
        {!open && <View style={[styles.glass, styles.dark]} />}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.paneTitle}>{open ? 'Look out of the window' : 'The window is dark'}</Text>
        <Small>
          {open ? 'Something in the news fits this idea.' : 'Nothing in the news fits this idea, so the window stays dark.'}
        </Small>
        {!open && leads && <Small style={{ color: colors.amber }}>{features.guide ? 'Ask your AI to look further' : ''}{features.guide && features.contributors ? ', or offer a story' : features.contributors ? 'Offer a story' : ''}</Small>}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  idea: { marginTop: -74, paddingHorizontal: 28, gap: 18 },
  tools: { flexDirection: 'row', gap: 10 },
  headline: { fontSize: 43, lineHeight: 44 },
  listen: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.line },
  listenButton: { minHeight: 48, minWidth: 48, flexDirection: 'row', alignItems: 'center', gap: 10 },
  handsFree: { justifyContent: 'space-between', borderBottomWidth: 1, borderColor: colors.line },
  listenText: { fontFamily: fonts.text, fontSize: 16.5, color: colors.ivory },
  pane: { flexDirection: 'row', gap: 18, alignItems: 'center', marginTop: 10 },
  glass: { width: 112, height: 148 },
  dark: { position: 'absolute', backgroundColor: 'rgba(8,5,4,0.84)' },
  paneTitle: { fontFamily: fonts.display, fontSize: 24, lineHeight: 27, color: colors.ivory, marginBottom: 5 },
  ends: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10 },
});
