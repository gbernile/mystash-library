import { useFocusEffect, useIsFocused, type StaticScreenProps } from '@react-navigation/native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View, type ListRenderItem } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useNarrator } from '../audio/NarratorProvider';
import { Artwork } from '../components/Artwork';
import { Icon } from '../components/Icon';
import { NotHere } from '../components/NotHere';
import { Player, playsHere } from '../components/Player';
import { useScrollArrows } from '../components/ScrollArrows';
import { BackButton, Body, Go, PlanButton, Small, Stage, Title, TopBar } from '../components/ui';
import { bookIdOf } from '../content/library';
import { useLibrary } from '../content/LibraryProvider';
import { byline, ideaOf, pageOfTalk, siteOf, type Talk } from '../content/talks';
import type { Book } from '../content/types';
import { tick } from '../haptics';
import { useNav, type Routes } from '../navigation/routes';
import { ROOM_NAMES } from '../rooms';
import { colors, fonts, useStage } from '../theme';
import { useTour } from '../today/useTour';
import { ListPage } from './Lists';

const HALL = require('../../assets/museum/lecture-hall.jpg') as number;
/** Height of the picture divided by its width, and where its screen is, as fractions of the width. */
const PICTURE = 1.3;
const SCREEN = { left: 0.119, top: 0.179, width: 0.762, height: 0.429 };

type Shown = Book & { talk: Talk };
const withTalk = (book: Book | undefined): book is Shown => !!book?.talk;

function TalkRow({ book }: { book: Shown }) {
  const nav = useNav();
  return (
    <Pressable accessibilityRole="button" onPress={() => nav.navigate('Talk', { bookId: book.id })} style={styles.row}>
      <View>
        <Artwork book={book} size="small" style={styles.thumb} />
        <View style={styles.thumbPlay}>
          <Icon name="play" size={18} filled />
        </View>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{book.talk.title}</Text>
        <Small>{byline(book.talk)}</Small>
        <Small style={{ color: colors.amber }}>With {book.shortTitle}</Small>
      </View>
    </Pressable>
  );
}

/** The lecture hall: tonight's three talks, which go with today's three books, and all the others by topic. */
export function HallScreen() {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { width } = useStage();
  const { watch, arrows } = useScrollArrows();
  const { byId, rooms } = useLibrary();
  const tour = useTour();
  const [tonight, setTonight] = useState<string[] | null>(null);
  // Comes back with another three after midnight
  useFocusEffect(
    useCallback(() => {
      let current = true;
      tour()
        .catch(() => [])
        .then((ids) => {
          if (current) setTonight(ids.map(bookIdOf));
        });
      return () => {
        current = false;
      };
    }, [tour]),
  );
  const talks = (tonight ?? []).map((id) => byId.get(id)).filter(withTalk);
  return (
    <Stage>
      <ScrollView {...watch} contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}>
        <View style={{ height: width * PICTURE }}>
          <Image source={HALL} accessibilityLabel="The museum’s lecture hall: rows of red seats facing a stage and a large screen" style={StyleSheet.absoluteFill} />
          <View style={[place(width), styles.center]}>
            <Text style={[styles.onScreen, { fontSize: width * 0.105, lineHeight: width * 0.115 }]}>Lecture hall</Text>
            <Text style={[styles.onScreenSmall, { fontSize: width * 0.04, lineHeight: width * 0.062 }]}>Talks on the ideas in this museum</Text>
          </View>
          <LinearGradient colors={['rgba(8,5,4,0)', colors.night]} style={styles.floor} />
        </View>
        <View style={styles.words}>
          <Title style={styles.sub}>Tonight’s program</Title>
          <Small style={{ marginBottom: 14 }}>
            {tonight && !talks.length ? 'Tonight’s program needs a connection. Try again when you’re online.' : 'One talk for each of today’s three books.'}
          </Small>
          {talks.map((book) => (
            <TalkRow key={book.id} book={book} />
          ))}
          <Title style={[styles.sub, { marginTop: 26, marginBottom: 6 }]}>By topic</Title>
          {ROOM_NAMES.map((room) => {
            const count = (rooms.get(room) ?? []).filter(withTalk).length;
            if (!count) return null;
            return (
              <Pressable key={room} accessibilityRole="button" onPress={() => nav.navigate('HallTopic', { room })} style={styles.topic}>
                <Body>{room}</Body>
                <View style={styles.topicEnd}>
                  <Small>{count} talks</Small>
                  <Icon name="next" size={22} />
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      {arrows}
      <TopBar>
        <BackButton dark />
        <PlanButton />
      </TopBar>
    </Stage>
  );
}

/** All the talks that go with one room's books, in the order of its walls. */
export function HallTopicScreen({ route }: StaticScreenProps<Routes['HallTopic']>) {
  const { rooms } = useLibrary();
  const { room } = route.params;
  const books = (rooms.get(room) ?? []).filter(withTalk);
  const row: ListRenderItem<Shown> = ({ item, index }) => (
    <>
      {item.section && item.section !== books[index - 1]?.section ? <Title style={styles.section}>{item.section}</Title> : null}
      <TalkRow book={item} />
    </>
  );
  return <ListPage category={room} title={room} note={`${books.length} talks, one for each book in the room`} data={books} renderItem={row} />;
}

/** One talk on the hall's screen. The player stays in place while the words scroll below, so nothing ever covers it. */
export function TalkScreen({ route }: StaticScreenProps<Routes['Talk']>) {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { width } = useStage();
  const { byId } = useLibrary();
  const { pause } = useNarrator();
  const here = useIsFocused();
  const [playing, setPlaying] = useState(false);
  const { bookId } = route.params;
  const book = byId.get(bookId);
  // A talk ends when you walk away from it, so it never speaks from behind another page
  useEffect(() => {
    if (!here) setPlaying(false);
  }, [here]);

  if (!withTalk(book)) {
    return (
      <NotHere title="We couldn’t find this talk" line="The link may be wrong, or the talk may have been taken down.">
        <Go label="See the lecture hall" onPress={() => nav.navigate('Hall')} />
      </NotHere>
    );
  }
  const { talk } = book;
  const site = siteOf(talk);
  const top = insets.top + 62;
  // YouTube's smallest player is 200 points high
  const height = Math.max(200, width * (9 / 16));
  const shift = top + height / 2 - (SCREEN.top + SCREEN.height / 2) * width;
  const openPage = () => Linking.openURL(pageOfTalk(talk));
  const play = () => {
    tick();
    pause();
    if (playsHere) setPlaying(true);
    else openPage();
  };
  return (
    <Stage>
      <View style={{ height: top + height + 34, overflow: 'hidden' }}>
        <View style={{ position: 'absolute', top: shift, width, height: width * PICTURE, opacity: playing ? 0.35 : 1 }}>
          <Image source={HALL} accessible={false} style={StyleSheet.absoluteFill} />
          {!playing && (
            <Pressable accessibilityRole="button" accessibilityLabel={`${playsHere ? 'Play' : 'Watch'} “${talk.title}”`} onPress={play} style={place(width)}>
              <Artwork book={book} style={StyleSheet.absoluteFill} />
              <View style={[StyleSheet.absoluteFill, styles.dim, styles.center]}>
                <View style={styles.play}>
                  <Icon name="play" size={34} filled />
                </View>
              </View>
            </Pressable>
          )}
        </View>
        {shift > 0 && <LinearGradient pointerEvents="none" colors={[colors.night, 'rgba(8,5,4,0)']} style={{ position: 'absolute', left: 0, right: 0, top: shift, height: 40 }} />}
        {!playing && <LinearGradient pointerEvents="none" colors={['rgba(8,5,4,0)', colors.night]} style={styles.edge} />}
        {playing && here && (
          <Animated.View entering={FadeIn.duration(250)} style={{ position: 'absolute', top, left: 0, width, height, backgroundColor: '#000' }}>
            <Player talk={talk} />
          </Animated.View>
        )}
      </View>
      <ScrollView contentContainerStyle={[styles.talkWords, { paddingBottom: insets.bottom + 28 }]}>
        <Title style={styles.talkTitle}>{talk.title}</Title>
        <Small>{byline(talk)}</Small>
        <Body style={{ marginTop: 10 }}>{talk.why}</Body>
        <Go label="See the idea behind it" onPress={() => nav.navigate('Idea', { id: ideaOf(book.id, talk), walk: 'book' })} />
        <Small style={{ marginTop: -8, marginBottom: 8 }}>
          From {book.shortTitle}, by {book.author}
        </Small>
        <View style={styles.ends}>
          <Go quiet label={`Open it on ${site}`} onPress={openPage} />
          <Go quiet label="More talks" onPress={() => nav.navigate('Hall', undefined, { pop: true })} />
        </View>
        <Small style={styles.fine}>
          {playsHere
            ? `The talk comes from ${site}. Your browser contacts ${site} only once you press play, and then ${site}’s own privacy policy applies.`
            : `The talk opens on ${site}, under ${site}’s own privacy policy.`}{' '}
          The museum chose it, and isn’t connected with the people who made it.
        </Small>
      </ScrollView>
      <TopBar>
        <BackButton dark />
        <PlanButton />
      </TopBar>
    </Stage>
  );
}

/** On an idea: the talk that goes with its book. */
export function TalkPane({ book, cardId }: { book: Book; cardId: string }) {
  const nav = useNav();
  const { features } = useLibrary();
  if (!features.hall || !withTalk(book)) return null;
  const { talk } = book;
  return (
    <Pressable accessibilityRole="button" onPress={() => nav.navigate('Talk', { bookId: book.id })} style={styles.pane}>
      <Image source={HALL} contentFit="cover" contentPosition="top" style={styles.paneHall} />
      <View style={{ flex: 1 }}>
        <Text style={styles.paneTitle}>{ideaOf(book.id, talk) === cardId ? 'There’s a talk on this' : 'A talk for this book'}</Text>
        <Small>{talk.title}</Small>
        <Small style={{ color: colors.amber }}>{byline(talk)}</Small>
      </View>
    </Pressable>
  );
}

const place = (width: number) => ({
  position: 'absolute' as const,
  left: SCREEN.left * width,
  top: SCREEN.top * width,
  width: SCREEN.width * width,
  height: SCREEN.height * width,
});

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  onScreen: { fontFamily: fonts.display, color: colors.ink, textAlign: 'center' },
  onScreenSmall: { fontFamily: fonts.text, color: colors.inkSoft, textAlign: 'center' },
  floor: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '34%' },
  words: { marginTop: -58, paddingHorizontal: 24 },
  sub: { fontSize: 32, lineHeight: 36 },
  section: { fontSize: 29, lineHeight: 33, marginTop: 14, marginBottom: 16 },
  row: { flexDirection: 'row', gap: 16, alignItems: 'center', marginBottom: 20 },
  thumb: { width: 92, height: 62 },
  thumbPlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(8,5,4,0.35)' },
  name: { fontFamily: fonts.display, fontSize: 23, lineHeight: 26, color: colors.ivory, marginBottom: 3 },
  topic: { minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.line },
  topicEnd: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dim: { backgroundColor: 'rgba(8,5,4,0.3)' },
  play: { width: 68, height: 68, borderRadius: 34, paddingLeft: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(8,5,4,0.72)' },
  edge: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 34 },
  talkWords: { paddingTop: 16, paddingHorizontal: 28, gap: 8 },
  talkTitle: { fontSize: 34, lineHeight: 37 },
  ends: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 6 },
  fine: { fontSize: 13, lineHeight: 19 },
  pane: { flexDirection: 'row', gap: 18, alignItems: 'center' },
  paneHall: { width: 112, height: 84 },
  paneTitle: { fontFamily: fonts.display, fontSize: 24, lineHeight: 27, color: colors.ivory, marginBottom: 5 },
});
