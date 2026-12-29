import { useFocusEffect, useIsFocused, type StaticScreenProps } from '@react-navigation/native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View, type ListRenderItem } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useNarrator } from '../audio/NarratorProvider';
import { Artwork } from '../components/Artwork';
import { Icon } from '../components/Icon';
import { NotHere } from '../components/NotHere';
import { Painting } from '../components/Painting';
import { Player, playsHere } from '../components/Player';
import { useScrollArrows } from '../components/ScrollArrows';
import { BackButton, Body, Go, PlanButton, Small, Stage, Title, TopBar } from '../components/ui';
import { bookIdOf } from '../content/library';
import { useLibrary } from '../content/LibraryProvider';
import { byline, ideaOf, pageOfFilm, siteOf, type Debate, type Film, type Talk } from '../content/talks';
import type { Book, Card } from '../content/types';
import { tick } from '../haptics';
import { plural, t } from '../i18n';
import { setBusy } from '../music/state';
import { useNav, type Routes } from '../navigation/routes';
import { ROOM_NAMES } from '../rooms';
import { colors, fonts, sheet, useStage } from '../theme';
import { useTour } from '../today/useTour';
import { ListPage } from './Lists';

const HALL = require('../../assets/museum/lecture-hall.jpg') as number;
/** Height of the picture divided by its width, and where its screen is, as fractions of the width. */
const PICTURE = 1.56;
const SCREEN = { left: 0.119, top: 0.574, width: 0.762, height: 0.429 };

type Shown = Book & { talk: Talk };
const withTalk = (book: Book | undefined): book is Shown => !!book?.talk;

function FilmRow({ book, onPress, children }: { book?: Book; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.row}>
      <View>
        {book && <Artwork book={book} size="small" style={styles.thumb} />}
        <View style={styles.thumbPlay}>
          <Icon name="play" size={18} filled />
        </View>
      </View>
      <View style={{ flex: 1 }}>{children}</View>
    </Pressable>
  );
}

function TalkRow({ book }: { book: Shown }) {
  const nav = useNav();
  return (
    <FilmRow book={book} onPress={() => nav.navigate('Talk', { bookId: book.id })}>
      <Text style={styles.name}>{book.talk.title}</Text>
      <Small>{byline(book.talk)}</Small>
      <Small style={{ color: colors.amber }}>{t('With {book}', { book: book.shortTitle })}</Small>
    </FilmRow>
  );
}

/** A debate shows the painting of the first book it argues about. */
const bookOf = (debate: Debate, byId: Map<string, Book>) => byId.get(bookIdOf(debate.ideas[0] ?? ''));

function DebateRow({ debate }: { debate: Debate }) {
  const nav = useNav();
  const { byId } = useLibrary();
  return (
    <FilmRow book={bookOf(debate, byId)} onPress={() => nav.navigate('Debate', { id: debate.id })}>
      <Text style={styles.name}>{debate.question}</Text>
      <Small>{byline(debate)}</Small>
      <Small style={{ color: colors.amber }}>{plural(debate.ideas.length, '{n} idea in the museum', '{n} ideas in the museum')}</Small>
    </FilmRow>
  );
}

/** A different debate each day, the same for everyone, going round the whole list. */
const debateOfTheDay = (debates: Debate[], now: Date) => debates[(Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5) * 7) % debates.length];

/** The lecture hall: tonight's three talks, which go with today's three books, a debate, and all the others by topic. */
export function HallScreen() {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { width } = useStage();
  const { watch, arrows } = useScrollArrows();
  const { byId, rooms, debates } = useLibrary();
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
  const debate = debateOfTheDay(debates, new Date());
  const talks = (tonight ?? []).map((id) => byId.get(id)).filter(withTalk);
  return (
    <Stage>
      {/* A computer's scrollbar would narrow the picture, and push the film off its screen */}
      <ScrollView {...watch} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}>
        <View style={{ height: width * PICTURE }}>
          <Image source={HALL} accessibilityLabel={t('The museum’s lecture hall: a vaulted stone room full of daylight, with rows of seats facing a large screen')} style={StyleSheet.absoluteFill} />
          <Painting style={place(width)} />
          <LinearGradient colors={['rgba(8,5,4,0)', colors.night]} style={styles.floor} />
        </View>
        <View style={styles.words}>
          <Title style={styles.sub}>{t('Lecture Hall')}</Title>
          <Small style={{ marginBottom: 26 }}>{t('Talks and debates on the ideas in this museum. On the screen: Raphael’s The School of Athens, painted in 1509–11, with Plato and Aristotle at its center.')}</Small>
          <Title style={styles.sub}>{t('Tonight’s program')}</Title>
          <Small style={{ marginBottom: 14 }}>
            {tonight && !talks.length ? t('Tonight’s program needs a connection. Try again when you’re online.') : t('One talk for each of today’s three books.')}
          </Small>
          {talks.map((book) => (
            <TalkRow key={book.id} book={book} />
          ))}
          {debate && (
            <>
              <Title style={[styles.sub, { marginTop: 26 }]}>{t('Tonight’s debate')}</Title>
              <Small style={{ marginBottom: 14 }}>{t('A recorded debate on a question the ideas here raise.')}</Small>
              <DebateRow debate={debate} />
              <Pressable accessibilityRole="button" onPress={() => nav.navigate('Debates')} style={styles.topic}>
                <Body>{t('All the debates')}</Body>
                <View style={styles.topicEnd}>
                  <Small>{plural(debates.length, '{n} questions', '{n} questions')}</Small>
                  <Icon name="next" size={22} />
                </View>
              </Pressable>
            </>
          )}
          <Title style={[styles.sub, { marginTop: 26, marginBottom: 6 }]}>{t('Talks by topic')}</Title>
          {ROOM_NAMES.map((room) => {
            const count = (rooms.get(room) ?? []).filter(withTalk).length;
            if (!count) return null;
            return (
              <Pressable key={room} accessibilityRole="button" onPress={() => nav.navigate('HallTopic', { room })} style={styles.topic}>
                <Body>{t(room)}</Body>
                <View style={styles.topicEnd}>
                  <Small>{plural(count, '{n} talks', '{n} talks')}</Small>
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
      {item.section && item.section !== books[index - 1]?.section ? <Title style={styles.section}>{t(item.section)}</Title> : null}
      <TalkRow book={item} />
    </>
  );
  return <ListPage category={room} title={t(room)} note={plural(books.length, '{n} talks, one for each book in the room', '{n} talks, one for each book in the room')} data={books} renderItem={row} />;
}

/** Every debate, by topic. */
export function DebatesScreen() {
  const { debates } = useLibrary();
  const listed = ROOM_NAMES.flatMap((room) => debates.filter((debate) => debate.room === room));
  const row: ListRenderItem<Debate> = ({ item, index }) => (
    <>
      {item.room !== listed[index - 1]?.room ? <Title style={styles.section}>{t(item.room)}</Title> : null}
      <DebateRow debate={item} />
    </>
  );
  return <ListPage category="Philosophy" title={t('Debates')} note={plural(listed.length, '{n} questions, each argued by real people and tied to the ideas it is about', '{n} questions, each argued by real people and tied to the ideas it is about')} data={listed} renderItem={row} />;
}

/** One film on the hall's screen. The player stays in place while the words scroll below, so nothing ever covers it. */
function OnScreen({ film, kind, book, children }: { film: Film; kind: 'talk' | 'debate'; book?: Book; children: ReactNode }) {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { width } = useStage();
  const { pause } = useNarrator();
  const here = useIsFocused();
  const [playing, setPlaying] = useState(false);
  // A film ends when you walk away from it, so it never speaks from behind another page
  useEffect(() => {
    if (!here) setPlaying(false);
  }, [here]);
  // The museum's music steps aside while a film plays
  useEffect(() => {
    setBusy('film', playing && here);
    return () => setBusy('film', false);
  }, [playing, here]);

  const site = siteOf(film);
  const top = insets.top + 62;
  // YouTube's smallest player is 200 points high
  const height = Math.max(200, width * (9 / 16));
  // YouTube allows nothing over its player
  const { watch, arrows } = useScrollArrows(undefined, top + height);
  const shift = top + height / 2 - (SCREEN.top + SCREEN.height / 2) * width;
  const openPage = () => Linking.openURL(pageOfFilm(film));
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
            <Pressable accessibilityRole="button" accessibilityLabel={playsHere ? t('Play “{title}”', { title: film.title }) : t('Watch “{title}”', { title: film.title })} onPress={play} style={place(width)}>
              {book && <Artwork book={book} style={StyleSheet.absoluteFill} />}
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
            <Player film={film} />
          </Animated.View>
        )}
      </View>
      <ScrollView {...watch} contentContainerStyle={[styles.talkWords, { paddingBottom: insets.bottom + 28 }]}>
        {children}
        <View style={styles.ends}>
          <Go quiet label={t('Open it on {site}', { site })} onPress={openPage} />
          <Go quiet label={kind === 'talk' ? t('More talks') : t('More debates')} onPress={() => (kind === 'talk' ? nav.navigate('Hall', undefined, { pop: true }) : nav.navigate('Debates', undefined, { pop: true }))} />
        </View>
        <Small style={styles.fine}>
          {playsHere
            ? kind === 'talk'
              ? t('The talk comes from {site}. Your browser contacts {site} only once you press play, and then {site}’s own privacy policy applies.', { site })
              : t('The debate comes from {site}. Your browser contacts {site} only once you press play, and then {site}’s own privacy policy applies.', { site })
            : kind === 'talk'
              ? t('The talk opens on {site}, under {site}’s own privacy policy.', { site })
              : t('The debate opens on {site}, under {site}’s own privacy policy.', { site })}{' '}
          {t('The museum chose it, and isn’t connected with the people who made it.')}
        </Small>
      </ScrollView>
      {arrows}
      <TopBar>
        <BackButton dark />
        <PlanButton />
      </TopBar>
    </Stage>
  );
}

export function TalkScreen({ route }: StaticScreenProps<Routes['Talk']>) {
  const nav = useNav();
  const book = useLibrary().byId.get(route.params.bookId);
  if (!withTalk(book)) return <NoFilm kind="talk" />;
  const { talk } = book;
  return (
    <OnScreen film={talk} kind="talk" book={book}>
      <Title style={styles.talkTitle}>{talk.title}</Title>
      <Small>{byline(talk)}</Small>
      <Body style={{ marginTop: 10 }}>{talk.why}</Body>
      <Go label={t('See the idea behind it')} onPress={() => nav.navigate('Idea', { id: ideaOf(book.id, talk), walk: 'book' })} />
      <Small style={{ marginTop: -8, marginBottom: 8 }}>
        {t('From {book}, by {author}', { book: book.shortTitle, author: book.author })}
      </Small>
    </OnScreen>
  );
}

/** One debate, and the ideas it argues about. */
export function DebateScreen({ route }: StaticScreenProps<Routes['Debate']>) {
  const nav = useNav();
  const { byId, debates, getDeck } = useLibrary();
  const debate = debates.find(({ id }) => id === route.params.id);
  const [cards, setCards] = useState<Card[]>([]);
  const ids = debate?.ideas.join(' ') ?? '';
  useEffect(() => {
    let current = true;
    const wanted = ids ? ids.split(' ') : [];
    const books = [...new Set(wanted.map(bookIdOf))];
    Promise.all(books.map((id) => getDeck(id).catch(() => []))).then((decks) => {
      const all = new Map(decks.flat().map((card) => [card.id, card]));
      if (current) setCards(wanted.map((id) => all.get(id)).filter((card) => !!card));
    });
    return () => {
      current = false;
    };
  }, [ids, getDeck]);

  if (!debate) return <NoFilm kind="debate" />;
  return (
    <OnScreen film={debate} kind="debate" book={bookOf(debate, byId)}>
      <Title style={styles.talkTitle}>{debate.question}</Title>
      <Small>{t('“{quote}”', { quote: debate.title })}</Small>
      <Small>{byline(debate)}</Small>
      <Body style={{ marginTop: 10 }}>{debate.why}</Body>
      <Title style={[styles.sub, { marginTop: 10 }]}>{t('Ideas at stake')}</Title>
      <View style={{ marginBottom: 12 }}>
        {cards.map((card) => {
          const book = byId.get(bookIdOf(card.id));
          return (
            <Pressable key={card.id} accessibilityRole="button" onPress={() => nav.navigate('Idea', { id: card.id, walk: 'book' })} style={styles.stake}>
              <View style={{ flex: 1 }}>
                <Body delta={-0.5}>{card.headline}</Body>
                <Small style={{ color: colors.amber }}>
                  {book?.author}, {book?.shortTitle}
                </Small>
              </View>
              <Icon name="next" size={18} color={colors.soft} />
            </Pressable>
          );
        })}
      </View>
    </OnScreen>
  );
}

function NoFilm({ kind }: { kind: 'talk' | 'debate' }) {
  const nav = useNav();
  return (
    <NotHere title={kind === 'talk' ? t('We couldn’t find this talk') : t('We couldn’t find this debate')}
      line={kind === 'talk' ? t('The link may be wrong, or the talk may have been taken down.') : t('The link may be wrong, or the debate may have been taken down.')}
    >
      <Go label={t('See the lecture hall')} onPress={() => nav.navigate('Hall')} />
    </NotHere>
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
        <Text style={styles.paneTitle}>{ideaOf(book.id, talk) === cardId ? t('There’s a talk on this') : t('Talk for this book')}</Text>
        <Small>{talk.title}</Small>
        <Small style={{ color: colors.amber }}>{byline(talk)}</Small>
      </View>
    </Pressable>
  );
}

/** On an idea: the debate that argues about it. */
export function DebatePane({ cardId }: { cardId: string }) {
  const nav = useNav();
  const { debates, features } = useLibrary();
  const debate = debates.find(({ ideas }) => ideas.includes(cardId));
  if (!features.hall || !debate) return null;
  return (
    <Pressable accessibilityRole="button" onPress={() => nav.navigate('Debate', { id: debate.id })} style={styles.pane}>
      <Image source={HALL} contentFit="cover" contentPosition="top" style={styles.paneHall} />
      <View style={{ flex: 1 }}>
        <Text style={styles.paneTitle}>{t('People debate this')}</Text>
        <Small>{debate.question}</Small>
        <Small style={{ color: colors.amber }}>{byline(debate)}</Small>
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

const styles = sheet(() => ({
  center: { alignItems: 'center', justifyContent: 'center' },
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
  stake: { flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: 58, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.line },
  ends: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 6 },
  fine: { fontSize: 13, lineHeight: 19 },
  pane: { flexDirection: 'row', gap: 18, alignItems: 'center' },
  paneHall: { width: 112, height: 84 },
  paneTitle: { fontFamily: fonts.display, fontSize: 24, lineHeight: 27, color: colors.ivory, marginBottom: 5 },
}));
