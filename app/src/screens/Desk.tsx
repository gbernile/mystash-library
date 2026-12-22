import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Text as SvgText } from 'react-native-svg';

import { BackButton, Body, Go, PlanButton, Small, Stage, Title, TopBar } from '../components/ui';
import { QuizQuestion } from '../components/QuizQuestion';
import { bookIdOf } from '../content/library';
import { useLibrary } from '../content/LibraryProvider';
import { useDeck } from '../content/useDeck';
import { useNav } from '../navigation/routes';
import { dayKey, daysAgo } from '../progress/days';
import { useProgress } from '../progress/ProgressProvider';
import { ROOM_NAMES, roomLook } from '../rooms';
import { colors, fonts, useStage } from '../theme';

function Row({ label, value, onPress, minHeight, first }: { label: string; value?: string; onPress: () => void; minHeight: number; first?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.row, { minHeight }, first && { borderTopWidth: 0 }]}>
      <Text style={styles.rowText}>{label}</Text>
      {value ? <Text style={[styles.rowText, { color: '#F0BE84' }]}>{value}</Text> : null}
    </Pressable>
  );
}

/** The front desk: settings live on its panel, and the objects on top work too. */
export function DeskScreen() {
  const nav = useNav();
  const { width, height } = useStage();
  const { settings, toggleSetting, streak } = useProgress();
  const minHeight = width * 0.114;
  return (
    <Stage style={{ backgroundColor: '#0d0806' }}>
      <ScrollView contentContainerStyle={{ height: Math.max(height, width * 2.15) }}>
        <Image source={require('../../assets/museum/desk.jpg')} accessibilityLabel="The museum’s reception desk, with a visitors’ book, a bell and a lamp" style={{ width, height: width * 2.3 }} />
        <Pressable
          accessibilityLabel="Open the visitors’ book"
          onPress={() => nav.navigate('Book')}
          style={{ position: 'absolute', left: '8%', width: '42%', top: width * 0.9, height: width * 0.16 }}
        />
        <Pressable
          accessibilityLabel="Reading lamp: change the text size"
          onPress={() => toggleSetting('largeText')}
          style={{ position: 'absolute', left: '66%', width: '24%', top: width * 0.68, height: width * 0.32 }}
        />
        <View style={{ position: 'absolute', left: '14%', right: '14%', top: width * 1.208 }}>
          <Row first minHeight={minHeight} label="Visitors’ book" value={`${streak} ${streak === 1 ? 'day' : 'days'}`} onPress={() => nav.navigate('Book')} />
          <Row minHeight={minHeight} label="News in the window" value={settings.window ? 'On' : 'Off'} onPress={() => toggleSetting('window')} />
          <Row minHeight={minHeight} label="Reading size" value={settings.largeText ? 'Large' : 'Medium'} onPress={() => toggleSetting('largeText')} />
          <Row minHeight={minHeight} label="About the museum" onPress={() => nav.navigate('About')} />
        </View>
      </ScrollView>
      <TopBar>
        <BackButton dark />
        <PlanButton />
      </TopBar>
    </Stage>
  );
}

const TILT = [-9, 6, -4, 11, -12, 4, 8];

/** Progress, as a page in the visitors' book. */
export function BookScreen() {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { rooms } = useLibrary();
  const { days, read, kept, quizzes, streak, readPerBook } = useProgress();
  const now = new Date();
  const week = [...'MTWTFSS'].map((letter, i) => ({ letter, date: daysAgo(((now.getDay() + 6) % 7) - i, now) }));
  const line = streak > 1 ? `${streak} days in a row` : days.length ? (streak ? 'You came today. Welcome.' : 'Good to see you again.') : 'The page is waiting for you.';
  return (
    <Stage>
      <Image source={require('../../assets/museum/page.jpg')} contentFit="fill" style={StyleSheet.absoluteFill} />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 64, paddingBottom: insets.bottom + 26, paddingLeft: 44, paddingRight: 26 }}>
        <Title style={{ color: colors.ink, fontSize: 43 }}>Visitors’ book</Title>
        <Text style={styles.hand}>{line}</Text>
        <View style={styles.week}>
          {week.map(({ letter, date }, i) => {
            const visited = days.includes(dayKey(date));
            return (
              <View key={i} accessible accessibilityLabel={`${date.toDateString()}${visited ? ', visited' : ''}`} style={styles.dayColumn}>
                {visited ? (
                  <View style={[styles.day, { borderColor: 'transparent', transform: [{ rotate: `${TILT[i]}deg` }] }]}>
                    <Svg width="112%" height="112%" viewBox="0 0 60 60">
                      <Circle cx={30} cy={30} r={27} fill="none" stroke={colors.stamp} strokeWidth={2.6} strokeDasharray="31 1.5 44 2 60 1" />
                      <Circle cx={30} cy={30} r={22} fill="none" stroke={colors.stamp} strokeWidth={1} />
                      <SvgText x={30} y={37} textAnchor="middle" fill={colors.stamp} fontSize={21} fontFamily={fonts.display}>
                        {date.getDate()}
                      </SvgText>
                    </Svg>
                  </View>
                ) : (
                  <View style={styles.day}>
                    <Text style={styles.dayNumber}>{date.getDate()}</Text>
                  </View>
                )}
                <Text style={styles.letter}>{letter}</Text>
              </View>
            );
          })}
        </View>
        <View style={styles.tally}>
          {([[read.length, 'ideas read'], [kept.length, 'kept'], [Object.keys(quizzes).length, 'quizzes']] as const).map(([n, label]) => (
            <View key={label}>
              <Text style={styles.big}>{n}</Text>
              <Text style={styles.letter}>{label}</Text>
            </View>
          ))}
        </View>
        <Title style={styles.sub}>Rooms you’ve seen</Title>
        {ROOM_NAMES.map((room) => {
          const books = rooms.get(room) ?? [];
          const seen = books.filter((b) => readPerBook.get(b.id)).length;
          return (
            <Pressable key={room} accessibilityRole="button" onPress={() => nav.navigate('Room', { room }, { pop: true })} style={styles.cover}>
              <Text style={styles.coverName}>{room}</Text>
              <View style={styles.track}>
                <View style={[styles.done, { width: `${books.length ? (seen / books.length) * 100 : 0}%` }]} />
              </View>
              <Text style={styles.letter}>
                {seen} of {books.length}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <TopBar>
        <View style={styles.inkBack}>
          <BackButton dark />
        </View>
        <PlanButton />
      </TopBar>
    </Stage>
  );
}

function DimPage({ title, children }: { title: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Stage>
      <Image source={roomLook('Philosophy').wallpaper} contentFit="cover" style={[StyleSheet.absoluteFill, { opacity: 0.16 }]} />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 66, paddingBottom: insets.bottom + 28, paddingHorizontal: 24 }}>
        <Title style={{ marginBottom: 24 }}>{title}</Title>
        {children}
      </ScrollView>
      <TopBar>
        <BackButton dark />
        <PlanButton />
      </TopBar>
    </Stage>
  );
}

const ABOUT = [
  ['The books', 'Every idea comes from a public-domain classic and shows the original words it is based on. Open “Go deeper” on any card to read them.'],
  ['The pictures', 'All in the public domain, from The Metropolitan Museum of Art’s open collection.'],
  ['The window', 'News is matched to ideas by keywords, automatically. When nothing fits, the window stays dark. The stories you see for now are samples.'],
  ['Opening later', 'A daily reminder, an audio guide, and a guide who answers questions using your own AI.'],
  ['The lecture hall', 'Talks by living speakers on the ideas you’ve read.'],
  ['Become a museum contributor', 'Send in an idea of your own. The best ones get hung, with your name on the label.'],
] as const;

export function AboutScreen() {
  return (
    <DimPage title="About the museum">
      {ABOUT.map(([name, text]) => (
        <View key={name} style={styles.about}>
          <Body>{name}</Body>
          <Small>{text}</Small>
        </View>
      ))}
    </DimPage>
  );
}

function TourQuestion({ id }: { id: string }) {
  const card = useDeck(bookIdOf(id)).cards.find((c) => c.id === id);
  return card ? (
    <View style={{ marginBottom: 34 }}>
      <QuizQuestion card={card} />
    </View>
  ) : null;
}

export function QuizScreen() {
  const nav = useNav();
  const { tour } = useProgress();
  return (
    <DimPage title="What stayed with you?">
      {tour?.ids.map((id) => <TourQuestion key={id} id={id} />)}
      <Go quiet label="Sign the visitors’ book" onPress={() => nav.navigate('Book')} />
    </DimPage>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 16, borderTopWidth: 1, borderTopColor: colors.line },
  rowText: { fontFamily: fonts.text, fontSize: 16.5, color: colors.ivory },
  hand: { fontFamily: fonts.hand, fontSize: 17, lineHeight: 36, color: colors.penInk, marginTop: 4 },
  week: { flexDirection: 'row', gap: 6, marginTop: 18 },
  dayColumn: { flex: 1, alignItems: 'center', gap: 4 },
  day: { width: '100%', aspectRatio: 1, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(70,45,25,0.45)', borderRadius: 40, alignItems: 'center', justifyContent: 'center' },
  dayNumber: { fontFamily: fonts.display, fontSize: 17, color: colors.inkSoft },
  letter: { fontFamily: fonts.text, fontSize: 13.5, color: colors.inkSoft },
  tally: { flexDirection: 'row', gap: 28, marginTop: 22 },
  big: { fontFamily: fonts.display, fontSize: 38, lineHeight: 42, color: colors.ink },
  sub: { color: colors.ink, fontSize: 25, lineHeight: 30, marginTop: 28, marginBottom: 8 },
  cover: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 40 },
  coverName: { fontFamily: fonts.text, fontSize: 16, color: colors.ink, width: 98 },
  track: { flex: 1, height: 3, backgroundColor: 'rgba(70,45,25,0.22)' },
  done: { height: 3, backgroundColor: colors.stamp },
  inkBack: { marginLeft: 4 },
  about: { borderTopWidth: 1, borderTopColor: colors.line, paddingVertical: 14, gap: 4 },
});
