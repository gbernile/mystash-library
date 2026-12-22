import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useLibrary } from '../content/LibraryProvider';
import type { Book, Card } from '../content/types';
import { canShare, copy, share } from '../guide/handOver';
import { messageFor, NEWS_OPENER, OPENERS, STORY_OPENER } from '../guide/question';
import { tick } from '../haptics';
import type { Story } from '../sources/types';
import { colors, fonts } from '../theme';
import { Body, Go, Small } from './ui';

/** Hands a question about an idea to the reader's own AI app. At the window, the question is about the news. */
export function AskGuide({ card, book, story, atWindow }: { card: Card; book: Book; story?: Story; atWindow?: boolean }) {
  const { webUrl } = useLibrary().catalog;
  const openers = !atWindow ? OPENERS : story ? [STORY_OPENER, NEWS_OPENER] : [NEWS_OPENER];
  const [question, setQuestion] = useState(atWindow ? openers[0]! : '');
  const [note, setNote] = useState<string | null>(null);
  const ready = !!question.trim();

  const change = (text: string) => {
    setQuestion(text);
    setNote(null);
  };
  const handOver = async (how: 'share' | 'copy') => {
    if (!ready) return;
    tick();
    const message = messageFor(question, { card, book, story, webUrl });
    try {
      if (how === 'share') await share(message);
      else setNote((await copy(message)) ? 'Copied. Paste it into your AI app.' : 'It couldn’t be copied here.');
    } catch {
      setNote(how === 'share' ? 'The share menu didn’t open. Copy the question instead.' : 'It couldn’t be copied here.');
    }
  };

  return (
    <View style={styles.box}>
      <Small>Pick a question or write your own. The museum adds the idea and its original words, and you take it to the AI app you already use.</Small>
      {openers.length > 1 &&
        openers.map((opener) => (
          <Pressable key={opener} accessibilityRole="radio" accessibilityState={{ checked: opener === question }} onPress={() => change(opener)} style={styles.opener}>
            <Body delta={-0.5} style={opener === question && { color: colors.amber }}>
              {opener}
            </Body>
          </Pressable>
        ))}
      <TextInput
        accessibilityLabel="Your question"
        placeholder="Or ask your own question"
        placeholderTextColor="#9A8D7D"
        value={question}
        onChangeText={change}
        multiline
        maxLength={500}
        style={styles.input}
      />
      <View style={styles.ways}>
        {canShare && <Go label="Send to my AI app" onPress={() => handOver('share')} style={!ready && styles.faint} />}
        <Go quiet={canShare} label="Copy" onPress={() => handOver('copy')} style={!ready && styles.faint} />
      </View>
      {note && <Small style={{ color: colors.amber }}>{note}</Small>}
      <Small>The answer comes from that app, not from the museum. AI can be wrong.</Small>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 10 },
  opener: { minHeight: 44, justifyContent: 'center' },
  input: { minHeight: 48, paddingVertical: 12, fontFamily: fonts.text, fontSize: 16.5, lineHeight: 24, color: colors.ivory, borderBottomWidth: 1, borderBottomColor: colors.line },
  ways: { flexDirection: 'row', justifyContent: 'space-between' },
  faint: { color: '#9A8D7D' },
});
