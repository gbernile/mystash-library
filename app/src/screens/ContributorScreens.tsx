import type { StaticScreenProps } from '@react-navigation/native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useState, type ReactNode } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Artwork } from '../components/Artwork';
import { Icon } from '../components/Icon';
import { NotHere } from '../components/NotHere';
import { Plaque } from '../components/Plaque';
import { QuizQuestion } from '../components/QuizQuestion';
import { useScrollArrows } from '../components/ScrollArrows';
import { BackButton, Body, DimPage, Fold, Go, PlanButton, Small, Stage, Title, TopBar } from '../components/ui';
import { asBook } from '../content/contributions';
import { useLibrary } from '../content/LibraryProvider';
import { standing, type Standing } from '../contribute/draft';
import { useContributions } from '../contribute/useContributions';
import { useNav, type Routes } from '../navigation/routes';
import { colors, fonts, useStage } from '../theme';

/** Height of the picture divided by its width. */
const PICTURE = 1.18;

/** Two niches in the wall: Analyze my content, and Contribute to the museum. */
export function MyContentScreen() {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { width, height } = useStage();
  const { watch, arrows } = useScrollArrows();
  const { features } = useLibrary();
  const doors = [
    features.match && { label: 'Analyze my content', line: 'Bring any text, article, video or recording, and see which classic ideas it meets. Only you see it.', left: 0, open: () => nav.navigate('Match') },
    features.contributors && { label: 'Contribute to the museum', line: 'Bring a classic idea, or a story for a dark window, and earn a plaque with your name.', left: 0.5, open: () => nav.navigate('Contribute') },
  ].filter((door) => !!door);
  return (
    <Stage>
      <ScrollView {...watch} bounces={false} contentContainerStyle={{ minHeight: height, paddingBottom: insets.bottom + 26 }}>
        <View style={{ width, height: width * PICTURE }}>
          <Image
            source={require('../../assets/museum/my-content.jpg')}
            accessibilityLabel="My content: two marble niches. In one, a reading glass over an open book. In the other, a painting above a blank bronze plaque"
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient colors={['rgba(8,5,4,0)', colors.night]} locations={[0.86, 1]} style={StyleSheet.absoluteFill} />
          {doors.map(({ label, left, open }) => (
            <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={open} style={{ position: 'absolute', left: left * width, top: width * 0.3, width: width / 2, bottom: 0 }} />
          ))}
        </View>
        <View style={styles.doors}>
          {doors.map(({ label, line, open }) => (
            <Pressable key={label} accessibilityRole="button" onPress={open} style={styles.door}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{label}</Text>
                <Small>{line}</Small>
              </View>
              <Icon name="next" size={22} />
            </Pressable>
          ))}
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

function Way({ picture, name, line, open }: { picture: ReactNode; name: string; line: string; open?: () => void }) {
  return (
    <Pressable accessibilityRole={open ? 'button' : undefined} disabled={!open} onPress={open} style={styles.way}>
      <View style={[styles.wayPicture, !open && { opacity: 0.45 }]}>{picture}</View>
      <View style={{ flex: 1 }}>
        {!open && <Text style={styles.soon}>COMING SOON</Text>}
        <Text style={[styles.name, !open && { color: colors.soft }]}>{name}</Text>
        <Small>{line}</Small>
      </View>
    </Pressable>
  );
}

/** What a visitor can bring to the museum. */
export function ContributeScreen() {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { width } = useStage();
  const { watch, arrows } = useScrollArrows();
  const { books } = useLibrary();
  const { idea } = useContributions();
  const brought = useBrought();
  const painting = books.find(({ id }) => id === 'how-to-live-24-hours') ?? books[0];
  return (
    <Stage>
      <ScrollView {...watch} contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}>
        <Plaque name={idea.name.trim() || 'Your name here'} thanks="With the museum’s thanks" width={width} />
        <View style={styles.page}>
          <Title>Contribute to the museum</Title>
          <Body>What you bring is checked word by word against its source. If the museum hangs it, a plaque with your name hangs beside it.</Body>
          <View>
            <Way
              picture={painting && <Artwork book={painting} size="small" style={styles.fill} />}
              name="A classic idea"
              line="By any author who died before 1946, from any book, whether we have it or not. Your AI app can prepare it with you."
              open={() => nav.navigate('Classic')}
            />
            <Way
              picture={
                <>
                  <Image source={require('../../assets/museum/window.jpg')} contentFit="cover" style={styles.fill} />
                  <View style={[styles.fill, styles.dark]} />
                </>
              }
              name="A story for a dark window"
              line="Found something in the news that fits an idea? Send the link, and open its window."
              open={() => nav.navigate('OfferStory', {})}
            />
            <Way picture={<Image source={require('../../assets/museum/plaque.jpg')} contentFit="cover" style={styles.fill} />} name="An idea of your own" line="Original ideas deserve a room of their own. We’re preparing it with care." />
          </View>
          {brought.length > 0 && (
            <View>
              <Title style={styles.sub}>What you contributed</Title>
              {brought.map(({ item, line }) => (
                <Pressable key={item.ref} accessibilityRole="button" onPress={() => nav.navigate('Brought', { ref: item.ref })} style={styles.door}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.name}>{item.headline}</Text>
                    <Small style={{ color: colors.amber }}>{line}</Small>
                  </View>
                  <Icon name="next" size={22} />
                </Pressable>
              ))}
            </View>
          )}
          <Go quiet label="To the visitors’ wall" onPress={() => nav.navigate('Wall')} />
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

const STANDS: Record<Standing, string> = {
  wall: 'It hangs on the visitors’ wall',
  window: 'It opened the window',
  leaving: 'Taken back, and coming down within a few days',
  checking: 'Only yours while the museum checks it',
  yours: 'Only yours',
};

/** What this device sent, and what became of it. */
export function useBrought() {
  const { visitorIdeas, visitorStories } = useLibrary();
  return useContributions().sent.map((item) => {
    const stands = standing(item, visitorIdeas, visitorStories);
    return { item, stands, line: STANDS[stands] };
  });
}

/** Something this visitor brought, as they wrote it. Only this device has this page. */
export function BroughtScreen({ route }: StaticScreenProps<Routes['Brought']>) {
  const nav = useNav();
  const { width } = useStage();
  const { visitorIdeas } = useLibrary();
  const { loaded, withdraw, forget } = useContributions();
  const found = useBrought().find(({ item }) => item.ref === route.params.ref);
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!found) {
    if (!loaded) return <Stage>{null}</Stage>;
    return (
      <NotHere title="This one isn’t here" line="What you bring to the museum is kept only on the device you sent it from.">
        <Go label="Your collection" onPress={() => nav.navigate('Collection', undefined, { pop: true })} />
      </NotHere>
    );
  }
  const { item, stands, line } = found;
  const { idea, offer } = item;
  const work = visitorIdeas.find(({ ref }) => ref === item.ref);
  const mine = stands === 'yours';
  const act = async () => {
    if (mine) {
      nav.navigate('Collection', undefined, { pop: true });
      return forget(item);
    }
    setFailed((await withdraw(item)) !== 'arrived');
    setAsking(false);
  };
  return (
    <DimPage title={item.headline}>
      <View style={{ gap: 16 }}>
        <Small style={{ color: colors.amber }}>{line}</Small>
        {idea && (
          <>
            <Small>
              {idea.author}, {idea.work}
            </Small>
            <Body>{idea.insight}</Body>
            <Body style={styles.takeaway}>{idea.takeaway}</Body>
            <View>
              <Fold title="Go deeper">
                <Body style={{ fontFamily: fonts.italic }}>“{idea.quote}”</Body>
                <Small>{[idea.place, idea.edition, idea.year].filter(Boolean).join(', ')}</Small>
                <Body delta={-0.5}>{idea.today}</Body>
                <Go label="Read it online" onPress={() => Linking.openURL(idea.link)} />
              </Fold>
              <Fold title="The question">
                <Body>{idea.question}</Body>
                <Small>Right: {idea.right}</Small>
                <Small>Wrong: {idea.wrong1}</Small>
                <Small>Wrong: {idea.wrong2}</Small>
              </Fold>
            </View>
          </>
        )}
        {offer && (
          <>
            <Body>{offer.why}</Body>
            <View>
              <Go label="Read the story" onPress={() => Linking.openURL(offer.link)} />
              <Go quiet label="See the idea" onPress={() => nav.navigate('Idea', { id: offer.card, walk: 'book' })} />
            </View>
          </>
        )}
        {(idea || offer) && (stands === 'wall' || stands === 'window') && (
          <View style={{ marginHorizontal: -24 }}>
            <Plaque name={(idea ?? offer)!.name} thanks={idea ? `Who brought us ${idea.author}’s words` : 'With the museum’s thanks'} width={width} />
          </View>
        )}
        <View>
          {stands === 'wall' && work && <Go label="See it on the wall" onPress={() => nav.navigate('VisitorIdea', { id: work.id })} />}
          {stands === 'window' && offer && <Go label="See it at the window" onPress={() => nav.navigate('Window', { id: offer.card })} />}
          {stands !== 'leaving' &&
            (asking ? (
              <Animated.View entering={FadeIn.duration(250)}>
                <Small>
                  {mine
                    ? 'This is the only copy. It can’t be brought back.'
                    : stands === 'checking'
                      ? 'The museum will delete it. It stays here in your collection.'
                      : 'It will be taken down, usually within a few days. It stays here in your collection.'}
                </Small>
                <View style={styles.two}>
                  <Go label={mine ? 'Remove it' : 'Take it back'} onPress={act} />
                  <Go quiet label="Leave it" onPress={() => setAsking(false)} />
                </View>
              </Animated.View>
            ) : (
              <Go quiet label={mine ? 'Remove it from your collection' : 'Take it back from the museum'} onPress={() => setAsking(true)} />
            ))}
          {failed && <Small style={{ color: colors.amber }}>That didn’t work. Check your connection and try again.</Small>}
        </View>
      </View>
    </DimPage>
  );
}

/** The classic ideas that visitors brought and the museum chose. */
export function WallScreen() {
  const nav = useNav();
  const { visitorIdeas } = useLibrary();
  return (
    <DimPage title="Visitors’ Wall">
      <Body style={{ marginBottom: 26 }}>
        {visitorIdeas.length ? 'Classic ideas that visitors found and brought to the museum.' : 'This wall is for classic ideas that visitors bring. Nothing hangs here yet, so the first plaque could be yours.'}
      </Body>
      {visitorIdeas.map((idea) => (
        <Pressable key={idea.id} accessibilityRole="button" onPress={() => nav.navigate('VisitorIdea', { id: idea.id })} style={styles.work}>
          <View style={styles.frame}>
            <Artwork book={asBook(idea)} style={styles.picture} />
          </View>
          <Text style={styles.name}>{idea.headline}</Text>
          <Small>
            {idea.author}, {idea.work}
          </Small>
          <Small style={{ color: colors.amber }}>Brought by {idea.name}</Small>
        </Pressable>
      ))}
      <Go label="Contribute to the museum" onPress={() => nav.navigate('Contribute')} />
    </DimPage>
  );
}

export function VisitorIdeaScreen({ route }: StaticScreenProps<Routes['VisitorIdea']>) {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { width, height } = useStage();
  const { watch, arrows } = useScrollArrows();
  const { visitorIdeas, byId } = useLibrary();
  const idea = visitorIdeas.find(({ id }) => id === route.params.id);
  if (!idea) {
    return (
      <NotHere title="This place on the wall is empty" line="The idea that hung here may have been taken down.">
        <Go label="To the visitors’ wall" onPress={() => nav.navigate('Wall', undefined, { pop: true })} />
      </NotHere>
    );
  }
  const book = idea.book ? byId.get(idea.book) : undefined;
  return (
    <Stage>
      <ScrollView {...watch} contentContainerStyle={{ paddingBottom: insets.bottom + 26 }}>
        <View style={{ height: Math.max(330, height * 0.56) }}>
          <Artwork book={asBook(idea)} style={StyleSheet.absoluteFill} />
          <LinearGradient colors={['rgba(8,5,4,0.3)', 'rgba(8,5,4,0)', 'rgba(8,5,4,0)', colors.night]} locations={[0, 0.22, 0.45, 0.99]} style={StyleSheet.absoluteFill} />
        </View>
        <View style={styles.idea}>
          <Title style={{ fontSize: 43, lineHeight: 44 }}>{idea.headline}</Title>
          <Small>
            {idea.author}, {idea.work}
          </Small>
          <Body>{idea.insight}</Body>
          <Body style={styles.takeaway}>{idea.takeaway}</Body>
          <View>
            <Fold title="Go deeper">
              <Body style={{ fontFamily: fonts.italic }}>“{idea.quote}”</Body>
              <Small>{idea.citation}</Small>
              <Body delta={-0.5}>{idea.today}</Body>
              <Go label="Read it online" onPress={() => Linking.openURL(idea.link)} />
              {book && <Go label={`See the ideas from ${book.shortTitle}`} onPress={() => nav.navigate('Ideas', { bookId: book.id })} />}
            </Fold>
            {idea.quiz && (
              <Fold title="Did it stay with you?">
                <QuizQuestion card={idea} />
              </Fold>
            )}
            {idea.art && (
              <Fold title="About the picture">
                <Body delta={-0.5}>
                  {idea.art.title}. {idea.art.artist}, {idea.art.date}. {idea.art.source}.
                </Body>
              </Fold>
            )}
          </View>
        </View>
        <View style={{ marginTop: 26 }}>
          <Plaque name={idea.name} thanks={`Who brought us ${idea.author}’s words`} width={width} />
        </View>
        <View style={[styles.ends, { marginHorizontal: 28 }]}>
          <Go quiet label={`Go into ${idea.room}`} onPress={() => nav.navigate('Room', { room: idea.room })} />
          <Go label="Bring one yourself" onPress={() => nav.navigate('Contribute')} />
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

const styles = StyleSheet.create({
  doors: { paddingHorizontal: 24, marginTop: 4 },
  door: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 16, borderTopWidth: 1, borderTopColor: colors.line },
  page: { paddingHorizontal: 24, paddingTop: 26, gap: 18 },
  way: { flexDirection: 'row', gap: 18, alignItems: 'center', paddingVertical: 16, borderTopWidth: 1, borderTopColor: colors.line },
  wayPicture: { width: 92, height: 112, borderWidth: 4, borderColor: '#8A6A3B', overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  dark: { backgroundColor: 'rgba(8,5,4,0.72)' },
  soon: { fontFamily: fonts.text, fontSize: 11.5, lineHeight: 18, letterSpacing: 1.8, color: colors.amber },
  work: { marginBottom: 34, gap: 4 },
  frame: { borderWidth: 7, borderColor: '#8A6A3B', marginBottom: 12, boxShadow: '0 10px 24px rgba(0,0,0,0.6)' },
  picture: { width: '100%', aspectRatio: 1.25 },
  name: { fontFamily: fonts.display, fontSize: 25, lineHeight: 28, color: colors.ivory, marginBottom: 2 },
  idea: { marginTop: -74, paddingHorizontal: 28, gap: 18 },
  takeaway: { fontFamily: fonts.italic, color: colors.amber },
  ends: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  sub: { fontSize: 29, lineHeight: 33, marginBottom: 12 },
  two: { flexDirection: 'row', justifyContent: 'space-between' },
});
