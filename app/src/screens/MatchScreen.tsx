import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Artwork } from '../components/Artwork';
import { PluginChoice } from '../components/HandOver';
import { Body, DimPage, Fold, Go, Small, Title } from '../components/ui';
import { useLibrary } from '../content/LibraryProvider';
import type { Book, Card } from '../content/types';
import { canShare, copy, share } from '../guide/handOver';
import { tick } from '../haptics';
import { CLOSE, FAR, given, mayNeedHelp, recordingMessage } from '../matcher/given';
import { canMatch, fetchArticle, findIdeas, type Progress } from '../matcher/meaning';
import { useNav } from '../navigation/routes';
import { useProgress } from '../progress/ProgressProvider';
import { colors, fonts } from '../theme';

type Match = { card: Card; book: Book; close: boolean; passage?: string };
type Outcome = { matches: Match[]; from?: string; careful: boolean };

const MOST = 6;
const shorten = (text: string) => (text.length > 110 ? `${text.slice(0, 110).replace(/\s+\S*$/, '')}…` : text);

function MatchRow({ match: { card, book, passage } }: { match: Match }) {
  const nav = useNav();
  return (
    <Pressable accessibilityRole="button" onPress={() => nav.navigate('Idea', { id: card.id, walk: 'book' })} style={styles.row}>
      <Artwork book={book} size="small" style={styles.thumb} />
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{card.headline}</Text>
        <Small style={{ color: colors.amber }}>
          {book.author}, {book.shortTitle}
        </Small>
        {passage && <Small style={{ marginTop: 4, fontStyle: 'italic' }}>Near “{shorten(passage)}”</Small>}
      </View>
    </Pressable>
  );
}

/** Match my content: the visitor's own text or an article's link goes in, and the closest ideas in the museum come out. */
export function MatchScreen() {
  const { byId, getDeck, catalog } = useLibrary();
  const { settings } = useProgress();
  const [box, setBox] = useState('');
  const [now, setNow] = useState<Progress | 'opening' | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const run = useRef(0);
  // Leaving the page drops the answer still on its way
  useEffect(() => () => void run.current++, []);
  const it = given(box);

  const find = async () => {
    setOutcome(null);
    if (it.kind === 'nothing') return setNote('Paste a text or a link first.');
    if (it.kind === 'short') return setNote('A few more words, please. A sentence is enough.');
    if (it.kind === 'recording') return setNote('That’s a video or a recording. See “A video or a recording” below.');
    tick();
    const mine = ++run.current;
    const current = () => mine === run.current;
    setNote(null);
    let text: string;
    let from: string | undefined;
    if (it.kind !== 'text') {
      setNow('opening');
      try {
        const article = await fetchArticle(it.url);
        text = article.title ? `${article.title}.\n${article.text}` : article.text;
        from = article.title || it.url;
      } catch (error) {
        if (!current()) return;
        setNow(null);
        const code = error instanceof Error ? error.message : '';
        return setNote(code === '429' ? 'That’s enough links for today. You can still paste the text itself.' : 'The museum couldn’t read that page. It may need a subscription or a sign-in. Copy the article’s text and paste it here instead.');
      }
    } else {
      text = it.text;
    }
    if (!current()) return;
    setNow({ step: 'reading', done: 0 });
    try {
      const { found, alone } = await findIdeas(text, (progress) => current() && setNow(progress));
      const near = found.filter(({ score, book }) => score >= FAR && byId.has(book)).slice(0, MOST);
      const matches = await Promise.all(
        near.map(async ({ book, index, score, passage }) => {
          const card = (await getDeck(book))[index];
          return card && { card, book: byId.get(book)!, close: score >= CLOSE, passage: alone ? undefined : passage };
        }),
      );
      if (current()) setOutcome({ matches: matches.filter((match) => !!match), from, careful: mayNeedHelp(text) });
    } catch {
      if (current()) setNote('That didn’t work. Check your connection and try again.');
    }
    if (current()) setNow(null);
  };

  const close = outcome?.matches.filter((match) => match.close) ?? [];
  const further = outcome?.matches.filter((match) => !match.close) ?? [];
  return (
    <DimPage title="Match my content">
      <View style={{ gap: 12 }}>
        <Body>Bring something you’ve read or written, and see which classic ideas it meets here.</Body>
        {canMatch ? (
          <>
            <TextInput
              accessibilityLabel="Your text, or a link to an article"
              placeholder="Paste a text, or a link to an article"
              placeholderTextColor="#9A8D7D"
              value={box}
              onChangeText={(text) => {
                setBox(text);
                setNote(null);
              }}
              multiline
              autoCorrect={false}
              style={styles.input}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Go label="Find the ideas" onPress={find} style={(!!now || it.kind === 'nothing') && styles.faint} />
              {!!box && (
                <Go
                  quiet
                  label="Clear"
                  onPress={() => {
                    run.current++;
                    setBox('');
                    setNote(null);
                    setNow(null);
                    setOutcome(null);
                  }}
                />
              )}
            </View>
            {now && (
              <Small accessibilityLiveRegion="polite" style={{ color: colors.amber }}>
                {now === 'opening' ? 'Opening the article…' : now.step === 'fetching' ? `Getting the museum’s reader ready, only this once: ${Math.round(now.done * 100)}%` : `Reading: ${Math.round(now.done * 100)}%`}
              </Small>
            )}
            {note && <Small style={{ color: colors.amber }}>{note}</Small>}
            {outcome && (
              <Animated.View entering={FadeIn.duration(350)} style={{ marginTop: 10 }}>
                {outcome.careful && (
                  <View style={styles.care}>
                    <Body>If any of this is about you, please talk to someone now. You don’t have to face it alone.</Body>
                    <Go label="Find free help in your country" onPress={() => Linking.openURL('https://findahelpline.com')} />
                  </View>
                )}
                {outcome.from && <Small style={{ marginBottom: 14 }}>From “{outcome.from}”</Small>}
                {close.length > 0 && <Title style={styles.sub}>Close to your text</Title>}
                {close.map((match) => (
                  <MatchRow key={match.card.id} match={match} />
                ))}
                {further.length > 0 && <Title style={styles.sub}>{close.length ? 'Further away' : 'Nothing very close, but perhaps'}</Title>}
                {further.map((match) => (
                  <MatchRow key={match.card.id} match={match} />
                ))}
                {!outcome.matches.length && !outcome.careful && <Body>Nothing in the museum comes close to this. Try a longer passage, or text in English.</Body>}
              </Animated.View>
            )}
            <Small>
              Your text stays in your browser: the museum never receives it. A link does go through the museum’s website, which opens the page for you and keeps nothing. The first time, about 30 MB is downloaded. The matching is automatic, so some ideas will fit better than others.
            </Small>
          </>
        ) : (
          <Small>Matching a text works in the web version for now: museum.continuami.com</Small>
        )}
        <View style={{ marginTop: 8 }}>
          <Fold title="A video or a recording" line="Your own AI app listens for you">
            <Recording url={it.kind === 'recording' ? it.url : undefined} plugin={settings.plugin} webUrl={catalog.webUrl} />
          </Fold>
        </View>
      </View>
    </DimPage>
  );
}

function Recording({ url, plugin, webUrl }: { url?: string; plugin: boolean; webUrl?: string }) {
  const [note, setNote] = useState<string | null>(null);
  const message = recordingMessage(url, plugin, webUrl);
  return (
    <>
      <PluginChoice handed="Only the recording" />
      <Small>
        {plugin
          ? 'Your AI listens, then searches the museum and brings back the ideas with their links.'
          : 'Your AI writes out the main points. Copy its answer, paste it into the box above, and the museum finds the ideas.'}
      </Small>
      <Small>{url ? `It will be asked about ${url}` : 'Paste the video’s link in the box above first, or attach the file in your AI app.'}</Small>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {canShare && <Go label="Send to my AI app" onPress={() => share(message).catch(() => setNote('The share menu didn’t open. Copy the request instead.'))} />}
        <Go quiet={canShare} label="Copy the request" onPress={async () => setNote((await copy(message).catch(() => false)) ? 'Copied. Paste it into your AI app.' : 'It couldn’t be copied here.')} />
      </View>
      {note && <Small style={{ color: colors.amber }}>{note}</Small>}
      <Small>Which videos and recordings it can open, and how long, depends on that app and your plan.</Small>
    </>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 132, maxHeight: 280, padding: 14, fontFamily: fonts.text, fontSize: 16.5, lineHeight: 25, color: colors.ivory, borderWidth: 1, borderColor: colors.line, backgroundColor: 'rgba(8,5,4,0.45)', textAlignVertical: 'top' },
  faint: { color: '#9A8D7D' },
  sub: { fontSize: 29, lineHeight: 33, marginTop: 6, marginBottom: 14 },
  row: { flexDirection: 'row', gap: 16, marginBottom: 20 },
  thumb: { width: 92, height: 72 },
  name: { fontFamily: fonts.display, fontSize: 23, lineHeight: 26, color: colors.ivory, marginBottom: 3 },
  care: { borderWidth: 1, borderColor: colors.amber, padding: 16, marginBottom: 18, gap: 6 },
});
