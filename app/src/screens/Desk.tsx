import { Image } from 'expo-image';
import { sign } from '../i18n/signs.ts';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NotHere } from '../components/NotHere';
import { useScrollArrows } from '../components/ScrollArrows';
import { BackButton, Body, DimPage, Go, PlanButton, Small, Stage, Title, TopBar } from '../components/ui';
import { QuizQuestion } from '../components/QuizQuestion';
import { Week } from '../components/Week';
import { PRIVACY_PAGE } from '../config';
import { bookIdOf } from '../content/library';
import { useLibrary } from '../content/LibraryProvider';
import { useDeck } from '../content/useDeck';
import { language as shownIn, localeOf, NATIVE, phrase, plural, t } from '../i18n';
import CREDITS from '../music/credits.json';
import { useNav } from '../navigation/routes';
import { today } from '../progress/days';
import { useProgress } from '../progress/ProgressProvider';
import { askToRemind, canRemind } from '../reminder/device';
import { nextHour } from '../reminder/plan';
import { ROOM_NAMES } from '../rooms';
import { colors, fonts, sheet, useStage } from '../theme';

function Row({ label, value, onPress, minHeight, first }: { label: string; value?: string; onPress: () => void; minHeight: number; first?: boolean }) {
  const { width } = useStage();
  // The panel is part of the picture, so the words shrink with it
  const size = { fontSize: Math.min(16.5, width * 0.0423) };
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.row, { minHeight }, first && { borderTopWidth: 0 }]}>
      <Text style={[styles.rowText, size]}>{label}</Text>
      {value ? <Text style={[styles.rowText, size, { color: '#F0BE84' }]}>{value}</Text> : null}
    </Pressable>
  );
}

const clock = (hour: number) => new Date(2000, 0, 1, hour).toLocaleTimeString(shownIn() === 'en' ? [] : localeOf(shownIn()), { hour: 'numeric', minute: '2-digit' });

/** The panel is full, so the language stands on the wooden foot of the desk. Fractions of the picture's width. */
const PLINTH = { top: 1.815, height: 0.12 };

/** The settings, on the panel of the front desk, and the objects on top work too. */
export function DeskScreen() {
  const nav = useNav();
  const { width, height } = useStage();
  const { watch, arrows } = useScrollArrows();
  const { settings, toggleSetting, setReminder } = useProgress();
  const { language, languages } = useLibrary();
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
  const minHeight = width * 0.085;
  return (
    <Stage style={{ backgroundColor: '#0d0806' }}>
      <ScrollView {...watch} contentContainerStyle={{ height: Math.max(height, width * 2.15), overflow: 'hidden' }}>
        <Image source={sign('desk')} accessibilityLabel={t('The museum’s front desk, with a visitors’ book, a bell and a lamp')} style={{ width, height: width * 2.3 }} />
        <Pressable
          accessibilityLabel={t('Open the visitors’ book')}
          onPress={() => nav.navigate('Book')}
          style={{ position: 'absolute', left: '8%', width: '42%', top: width * 0.9, height: width * 0.16 }}
        />
        <Pressable
          accessibilityLabel={t('Reading lamp: change the text size')}
          onPress={() => toggleSetting('largeText')}
          style={{ position: 'absolute', left: '66%', width: '24%', top: width * 0.68, height: width * 0.32 }}
        />
        <View style={{ position: 'absolute', left: '14%', right: '14%', top: width * 1.24 }}>
          <Row
            first
            minHeight={minHeight}
            label={t('Daily reminder')}
            value={!canRemind ? t('Phone app only') : blocked ? t('Allow in Settings') : settings.reminder === null ? t('Off') : clock(settings.reminder)}
            onPress={changeReminder}
          />
          <Row minHeight={minHeight} label={t('Start with Today’s Special')} value={settings.special ? t('On') : t('Off')} onPress={() => toggleSetting('special')} />
          <Row minHeight={minHeight} label={t('News in the window')} value={settings.window ? t('On') : t('Off')} onPress={() => toggleSetting('window')} />
          <Row minHeight={minHeight} label={t('Text size')} value={settings.largeText ? t('Large') : t('Normal')} onPress={() => toggleSetting('largeText')} />
          <Row minHeight={minHeight} label={t('About the museum')} onPress={() => nav.navigate('About')} />
        </View>
        {languages.length > 1 && (
          <Pressable accessibilityRole="button" onPress={() => nav.navigate('Language')} style={[styles.plinth, { top: width * PLINTH.top, height: width * PLINTH.height }]}>
            <Text style={[styles.rowText, { fontSize: Math.min(16.5, width * 0.0423) }]}>{t('Language')}</Text>
            <Text style={[styles.rowText, { fontSize: Math.min(16.5, width * 0.0423), color: '#F0BE84' }]}>{NATIVE[language]}</Text>
          </Pressable>
        )}
      </ScrollView>
      {arrows}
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
  const { watch, arrows } = useScrollArrows();
  const { rooms, features } = useLibrary();
  const { days, read, kept, quizzes, streak, readPerBook } = useProgress();
  const line = streak > 1 ? plural(streak, '{n} day in a row', '{n} days in a row') : days.length ? (streak ? t('You came today. Welcome.') : t('Good to see you again.')) : t('The page is waiting for you.');
  return (
    <Stage>
      <Image source={require('../../assets/museum/page.jpg')} contentFit="fill" style={StyleSheet.absoluteFill} />
      <ScrollView {...watch} contentContainerStyle={{ paddingTop: insets.top + 64, paddingBottom: insets.bottom + 26, paddingLeft: 44, paddingRight: 26 }}>
        <Title style={{ color: colors.ink, fontSize: 43 }}>{t('Visitors’ Book')}</Title>
        <Text style={styles.hand}>{line}</Text>
        <View style={styles.week}>
          <Week tone="paper" />
        </View>
        <View style={styles.tally}>
          {([[read.length, plural(read.length, 'ideas read', 'ideas read')], [kept.length, plural(kept.length, 'kept', 'kept')], [Object.keys(quizzes).length, plural(Object.keys(quizzes).length, 'quizzes', 'quizzes')]] as const).map(([n, label]) => (
            <View key={label}>
              <Text style={styles.big}>{n}</Text>
              <Text style={styles.letter}>{label}</Text>
            </View>
          ))}
        </View>
        <Title style={styles.sub}>{t('Rooms you’ve seen')}</Title>
        {ROOM_NAMES.map((room) => {
          const books = rooms.get(room) ?? [];
          const seen = books.filter((b) => readPerBook.get(b.id)).length;
          return (
            <Pressable key={room} accessibilityRole="button" onPress={() => nav.navigate('Room', { room }, { pop: true })} style={styles.cover}>
              <Text style={[styles.coverName, { width: Math.max(98, 8.6 * Math.max(...ROOM_NAMES.map((name) => t(name).length))) }]}>{t(room)}</Text>
              <View style={styles.track}>
                <View style={[styles.done, { width: `${books.length ? (seen / books.length) * 100 : 0}%` }]} />
              </View>
              <Text style={styles.letter}>
                {plural(books.length, '{seen} of {n} books', '{seen} of {n} books', { seen })}
              </Text>
            </Pressable>
          );
        })}
        {features.contributors && (
          <Pressable accessibilityRole="button" onPress={() => nav.navigate('Contribute')} style={styles.invite}>
            <Text style={styles.inviteName}>{t('Contribute to the museum')}</Text>
            <Text style={styles.letter}>{t('Bring a classic idea or a story from the news. What the museum chooses carries a plaque with your name.')}</Text>
          </Pressable>
        )}
      </ScrollView>
      {arrows}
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
  [phrase('Books'), phrase('Every idea comes from a public-domain classic and shows the original words it is based on. Open “Go deeper” on any idea to read them, and to step into the book itself. A book you’ve opened stays on your device.')],
  [phrase('Pictures'), phrase('All in the public domain, from The Metropolitan Museum of Art’s open collection.')],
  [
    phrase('Window'),
    phrase('Stories from the public feeds of news sites are matched to ideas by meaning, automatically, a few times a day. When nothing fits, the window stays dark. You can close it in Settings, under “News in the window”.'),
  ],
  [phrase('Audio guide'), phrase('Reads any idea aloud. “Short card” reads the idea itself, and “Play all” goes on with the original words and “Go deeper”. Choose “Hands-free” to hear one idea after another, at the length you chose.')],
  [phrase('AI guide'), phrase('Takes your question to the AI app you already use, together with the idea and its original words. Ask on any idea, or at the reception. The museum never sees that conversation. Add the free museum plugin to your AI, and it can look through every room and link you to what it finds. The plugin sees only what your AI searches for, and stores nothing. What an AI says can be wrong.')],
  [phrase('Lecture hall'), phrase('One talk for each book, chosen by the museum from TED, TED-Ed, After Skool, universities and other museums. Beside them, recorded debates on the questions the ideas raise. They play in the makers’ own players, and only when you press play.')],
  [phrase('Analyze my content'), phrase('In “My content”, at the reception. Paste a text or a link to an article, on any subject, and the museum finds the ideas closest to it. Your text is read in your own browser and never reaches the museum. For a video or a recording, your own AI app does the listening.')],
  [phrase('Contribute to the museum'), phrase('Bring a classic idea by an author who died before 1946, or a news story for an idea whose window is dark. Your own AI app can prepare the card with you. The museum checks every word against the source, and chooses. What it chooses carries a plaque with your name, and you can take it back at any time. Original ideas are coming soon.')],
] as const;

export function AboutScreen() {
  const { features } = useLibrary();
  return (
    <DimPage title={t('About the museum')}>
      {ABOUT.map(([name, text]) => (
        <View key={name} style={styles.about}>
          <Body>{t(name)}</Body>
          <Small>{t(text)}</Small>
        </View>
      ))}
      {features.music && (
        <View style={styles.about}>
          <Body>{t('Music')}</Body>
          <Small>{t('One piece for each room, played softly. The button beside “Back” switches it off on every screen. All the recordings are free to use:')}</Small>
          {CREDITS.map((credit) => (
            <Small key={credit.id}>
              {credit.work}. {credit.by}, {credit.license === 'public domain' ? t('public domain') : credit.license}.
            </Small>
          ))}
        </View>
      )}
      <View style={styles.about}>
        <Body>{t('Privacy')}</Body>
        <Small>{t('No accounts, no advertising, no tracking. What you read and keep stays on your device.')}</Small>
        <Go label={t('Read the privacy page')} onPress={() => Linking.openURL(PRIVACY_PAGE)} />
      </View>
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

/** After the third idea: one question on each of those seen, before the farewell. */
export function QuizScreen() {
  const nav = useNav();
  const { tour, quizzes, readIds } = useProgress();
  const seen = tour && tour.day === today() ? tour.ids.filter((id) => readIds.has(id)) : [];
  if (!seen.length) {
    return (
      <NotHere title={t('No questions yet')} line={t('They are about today’s three ideas, once you’ve seen them.')}>
        <Go label={t('To the reception')} onPress={() => nav.navigate('Reception', undefined, { pop: true })} />
      </NotHere>
    );
  }
  const answered = seen.some((id) => id in quizzes);
  return (
    <DimPage title={t('What stayed with you?')}>
      {seen.map((id) => (
        <TourQuestion key={id} id={id} />
      ))}
      <Go label={answered ? t('Finish for today') : t('Skip the quiz')} onPress={() => nav.navigate('Closing')} />
    </DimPage>
  );
}

const styles = sheet(() => ({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 16, borderTopWidth: 1, borderTopColor: colors.line },
  plinth: { position: 'absolute', left: '14%', right: '14%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 16 },
  rowText: { fontFamily: fonts.text, fontSize: 16.5, color: colors.ivory },
  hand: { fontFamily: fonts.hand, fontSize: 17, lineHeight: 36, color: colors.penInk, marginTop: 4 },
  week: { marginTop: 18 },
  letter: { fontFamily: fonts.text, fontSize: 13.5, color: colors.inkSoft },
  tally: { flexDirection: 'row', gap: 28, marginTop: 22 },
  big: { fontFamily: fonts.display, fontSize: 38, lineHeight: 42, color: colors.ink },
  sub: { color: colors.ink, fontSize: 25, lineHeight: 30, marginTop: 28, marginBottom: 8 },
  invite: { marginTop: 26, padding: 16, gap: 4, borderWidth: 1, borderColor: 'rgba(43,29,20,0.35)' },
  inviteName: { fontFamily: fonts.display, fontSize: 25, lineHeight: 28, color: colors.stamp },
  cover: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 40 },
  coverName: { fontFamily: fonts.text, fontSize: 16, color: colors.ink },
  track: { flex: 1, height: 3, backgroundColor: 'rgba(70,45,25,0.22)' },
  done: { height: 3, backgroundColor: colors.stamp },
  inkBack: { marginLeft: 4 },
  about: { borderTopWidth: 1, borderTopColor: colors.line, paddingVertical: 14, gap: 4 },
}));
