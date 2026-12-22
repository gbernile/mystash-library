import type { StaticScreenProps } from '@react-navigation/native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState, type ReactNode } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { Artwork } from '../components/Artwork';
import { Icon } from '../components/Icon';
import { QuizQuestion } from '../components/QuizQuestion';
import { BackButton, Body, Go, PlanButton, Small, Stage, Title, TopBar, styles as ui } from '../components/ui';
import { bookIdOf } from '../content/library';
import { useLibrary } from '../content/LibraryProvider';
import type { Book, Card } from '../content/types';
import { useDeck } from '../content/useDeck';
import { useNav, type Routes, type Walk } from '../navigation/routes';
import { useProgress } from '../progress/ProgressProvider';
import { useStories } from '../sources/StoriesProvider';
import { colors, fonts, useStage } from '../theme';

export function IdeaScreen({ route }: StaticScreenProps<Routes['Idea']>) {
  const nav = useNav();
  const { id, walk } = route.params;
  const { byId } = useLibrary();
  const { cards, loading } = useDeck(bookIdOf(id));
  const { kept, tour } = useProgress();

  // The list being walked is fixed on arrival, so un-keeping an idea doesn't pull it from under the reader
  const [fixed] = useState(() => (walk === 'kept' ? kept.map((k) => k.id) : walk === 'today' ? (tour?.ids ?? [id]) : null));
  const ids = fixed ?? cards.map((c) => c.id);
  const at = ids.indexOf(id);
  const card = cards.find((c) => c.id === id);
  const book = byId.get(bookIdOf(id));

  if (!card || !book) {
    return (
      <Stage style={{ justifyContent: 'center', padding: 28 }}>
        {!loading && (
          <>
            <Title>{book ? 'This room is still locked' : 'This work has moved'}</Title>
            <Body style={{ marginTop: 14 }}>
              {book ? 'A book needs a connection the first time you open it.' : 'We couldn’t find this idea in the museum.'}
            </Body>
          </>
        )}
        <TopBar>
          <BackButton />
        </TopBar>
      </Stage>
    );
  }

  const go = (step: number) => {
    const next = ids[at + step];
    if (next) nav.setParams({ id: next });
    else if (step > 0 && walk === 'today') nav.navigate('Closing');
  };
  return <Reader key={id} card={card} book={book} walk={walk} at={at} count={ids.length} go={go} />;
}

function Reader({ card, book, walk, at, count, go }: { card: Card; book: Book; walk: Walk; at: number; count: number; go: (step: number) => void }) {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { width, height } = useStage();
  const { markRead, toggleKept, kept } = useProgress();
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

  const where = walk === 'today' ? `Work ${at + 1} of ${count}` : walk === 'kept' ? `${at + 1} of ${count} kept` : `Idea ${at + 1} of ${count}`;
  const nextLabel = walk === 'today' ? (at < count - 1 ? 'Next work' : 'Finish for today') : 'Next idea';
  const pictureHeight = Math.max(330, height * 0.56);

  return (
    <Stage>
      <GestureDetector gesture={pan} touchAction="pan-y">
        <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 26 }}>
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
            <Body>{card.insight}</Body>
            <Body style={styles.takeaway}>{card.takeaway}</Body>
            <WindowPane card={card} />
            <View>
              <Fold title="Go deeper">
                <Body style={{ fontFamily: fonts.italic }}>“{card.sourceQuote}”</Body>
                <Small>{card.sourceCitation}</Small>
                {card.deepDive.split(/\n+/).map((text, i) => (
                  <Body key={i} delta={-0.5}>
                    {text}
                  </Body>
                ))}
                {card.sourceUrl?.startsWith('https://') && (
                  <Go label="Read the original" onPress={() => Linking.openURL(card.sourceUrl!)} />
                )}
              </Fold>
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
      <TopBar>
        <BackButton dark />
        <View style={styles.tools}>
          <PlanButton />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isKept ? 'Take this idea out of your collection' : 'Keep this idea'}
            accessibilityState={{ selected: isKept }}
            onPress={() => toggleKept(card.id, card.headline)}
            style={[ui.icon, ui.disc]}
          >
            <Icon name="keep" filled={isKept} color={isKept ? colors.amber : colors.ivory} />
          </Pressable>
        </View>
      </TopBar>
    </Stage>
  );
}

function WindowPane({ card }: { card: Card }) {
  const nav = useNav();
  const { ready, windowFor } = useStories();
  const view = windowFor(card);
  if (view.state === 'off' || !ready) return null;
  const open = view.state === 'open';
  return (
    <Pressable accessibilityRole={open ? 'button' : undefined} disabled={!open} onPress={() => nav.navigate('Window', { id: card.id })} style={styles.pane}>
      <View>
        <Image source={require('../../assets/museum/window.jpg')} contentFit="cover" style={styles.glass} />
        {!open && <View style={[styles.glass, styles.dark]} />}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.paneTitle}>{open ? 'Look out of the window' : 'The window is dark'}</Text>
        <Small>
          {open ? 'Something happening today fits this idea.' : 'Nothing in today’s news truly fits this idea, so we left it that way.'}
        </Small>
      </View>
    </Pressable>
  );
}

function Fold({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.fold}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={styles.foldHead}>
        <Body>{title}</Body>
        <View style={open && { transform: [{ rotate: '90deg' }] }}>
          <Icon name="next" size={22} />
        </View>
      </Pressable>
      {open && (
        <Animated.View entering={FadeIn.duration(250)} style={styles.foldBody}>
          {children}
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  idea: { marginTop: -74, paddingHorizontal: 28, gap: 18 },
  tools: { flexDirection: 'row', gap: 10 },
  headline: { fontSize: 43, lineHeight: 44 },
  takeaway: { fontFamily: fonts.italic, color: colors.amber },
  pane: { flexDirection: 'row', gap: 18, alignItems: 'center', marginTop: 10 },
  glass: { width: 112, height: 148 },
  dark: { position: 'absolute', backgroundColor: 'rgba(8,5,4,0.84)' },
  paneTitle: { fontFamily: fonts.display, fontSize: 24, lineHeight: 27, color: colors.ivory, marginBottom: 5 },
  fold: { borderTopWidth: 1, borderTopColor: colors.line },
  foldHead: { minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  foldBody: { gap: 14, paddingTop: 4, paddingBottom: 22 },
  ends: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10 },
});
