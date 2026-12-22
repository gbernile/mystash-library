import { Image } from 'expo-image';
import { useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackButton, Body, DimPage, Go, PlanButton, Small, Stage, Title, TopBar } from '../components/ui';
import { QuizQuestion } from '../components/QuizQuestion';
import { Week } from '../components/Week';
import { bookIdOf } from '../content/library';
import { useLibrary } from '../content/LibraryProvider';
import { useDeck } from '../content/useDeck';
import { canConnect } from '../guide/ask';
import { useGuide } from '../guide/GuideProvider';
import { useNav } from '../navigation/routes';
import { useProgress } from '../progress/ProgressProvider';
import { askToRemind, canRemind } from '../reminder/device';
import { nextHour } from '../reminder/plan';
import { ROOM_NAMES } from '../rooms';
import { colors, fonts, useStage } from '../theme';

function Row({ label, value, onPress, minHeight, first }: { label: string; value?: string; onPress: () => void; minHeight: number; first?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.row, { minHeight }, first && { borderTopWidth: 0 }]}>
      <Text style={styles.rowText}>{label}</Text>
      {value ? <Text style={[styles.rowText, { color: '#F0BE84' }]}>{value}</Text> : null}
    </Pressable>
  );
}

const clock = (hour: number) => new Date(2000, 0, 1, hour).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

/** The front desk: settings live on its panel, and the objects on top work too. */
export function DeskScreen() {
  const nav = useNav();
  const { width, height } = useStage();
  const { settings, toggleSetting, setReminder } = useProgress();
  const guide = useGuide();
  const [blocked, setBlocked] = useState(false);
  const changeReminder = async () => {
    if (!canRemind) return;
    const hour = nextHour(settings.reminder);
    const allowed = hour === null || (await askToRemind().catch(() => false));
    // Once refused, a phone doesn't ask again: only its own settings can change that
    if (!allowed && blocked) Linking.openSettings().catch(() => {});
    setBlocked(!allowed);
    setReminder(allowed ? hour : null);
  };
  const minHeight = width * 0.086;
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
        <View style={{ position: 'absolute', left: '14%', right: '14%', top: width * 1.243 }}>
          <Row
            first
            minHeight={minHeight}
            label="Daily reminder"
            value={!canRemind ? 'In the phone app' : blocked ? 'Allow in Settings' : settings.reminder === null ? 'Off' : clock(settings.reminder)}
            onPress={changeReminder}
          />
          <Row minHeight={minHeight} label="News in the window" value={settings.window ? 'On' : 'Off'} onPress={() => toggleSetting('window')} />
          <Row minHeight={minHeight} label="Reading size" value={settings.largeText ? 'Large' : 'Medium'} onPress={() => toggleSetting('largeText')} />
          {guide.open && (
            <Row
              minHeight={minHeight}
              label="Ask the guide"
              value={guide.connected ? 'On' : canConnect ? 'Set up' : 'See how'}
              onPress={() => nav.navigate('Guide')}
            />
          )}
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

/** Progress, as a page in the visitors' book. */
export function BookScreen() {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { rooms } = useLibrary();
  const { days, read, kept, quizzes, streak, readPerBook } = useProgress();
  const line = streak > 1 ? `${streak} days in a row` : days.length ? (streak ? 'You came today. Welcome.' : 'Good to see you again.') : 'The page is waiting for you.';
  return (
    <Stage>
      <Image source={require('../../assets/museum/page.jpg')} contentFit="fill" style={StyleSheet.absoluteFill} />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 64, paddingBottom: insets.bottom + 26, paddingLeft: 44, paddingRight: 26 }}>
        <Title style={{ color: colors.ink, fontSize: 43 }}>Visitors’ book</Title>
        <Text style={styles.hand}>{line}</Text>
        <View style={styles.week}>
          <Week tone="paper" />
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

const ABOUT = [
  ['The books', 'Every idea comes from a public-domain classic and shows the original words it is based on. Open “Go deeper” on any card to read them, and to step into the book itself. A book you’ve opened stays on your phone.'],
  ['The pictures', 'All in the public domain, from The Metropolitan Museum of Art’s open collection.'],
  [
    'The window',
    Platform.OS === 'web'
      ? 'News is matched to ideas by keywords, automatically. When nothing fits, the window stays dark. The stories here are samples: real ones need the phone app.'
      : 'Your phone reads the public feeds of news sites and matches stories to ideas by keywords, automatically. When nothing fits, the window stays dark. You can close it at the front desk.',
  ],
  ['The audio guide', 'Reads any idea aloud. Choose “Hands-free” to hear one after another.'],
  ['The guide', 'Answers questions about an idea with AI, if you connect your own account. What it says can be wrong.'],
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

/** After the third work: one question on each, before the farewell. */
export function QuizScreen() {
  const nav = useNav();
  const { tour, quizzes } = useProgress();
  const answered = tour?.ids.some((id) => id in quizzes);
  return (
    <DimPage title="What stayed with you?">
      {tour?.ids.map((id) => <TourQuestion key={id} id={id} />)}
      <Go label={answered ? 'Finish for today' : 'Skip the quiz'} onPress={() => nav.navigate('Closing')} />
    </DimPage>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 16, borderTopWidth: 1, borderTopColor: colors.line },
  rowText: { fontFamily: fonts.text, fontSize: 16.5, color: colors.ivory },
  hand: { fontFamily: fonts.hand, fontSize: 17, lineHeight: 36, color: colors.penInk, marginTop: 4 },
  week: { marginTop: 18 },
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
