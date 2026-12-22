import { useState } from 'react';
import { Linking, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { PLUGIN_PAGE } from '../config';
import { useLibrary } from '../content/LibraryProvider';
import type { Book, Card } from '../content/types';
import { canShare, copy, share } from '../guide/handOver';
import { messageFor, openersFor } from '../guide/question';
import { tick } from '../haptics';
import { useProgress } from '../progress/ProgressProvider';
import type { Story } from '../sources/types';
import { colors, fonts } from '../theme';
import { Body, Go, Small } from './ui';

/**
 * Hands a question about an idea to the reader's own AI app. At the window, the question is about the news.
 * The app can't see whether that AI has the museum plugin, so the reader says.
 */
export function AskGuide({ card, book, story, atWindow }: { card: Card; book: Book; story?: Story; atWindow?: boolean }) {
  const { webUrl } = useLibrary().catalog;
  const { settings, toggleSetting } = useProgress();
  const { plugin } = settings;
  const openers = openersFor({ atWindow, story: !!story, plugin });
  const [question, setQuestion] = useState(atWindow ? openers[0]! : '');
  const [note, setNote] = useState<string | null>(null);
  const ready = !!question.trim();

  const change = (text: string) => {
    setQuestion(text);
    setNote(null);
  };
  const choose = (added: boolean) => {
    if (added === plugin) return;
    tick();
    toggleSetting('plugin');
    // A ready-made question may only make sense for the other choice. The reader's own words stay.
    const next = openersFor({ atWindow, story: !!story, plugin: added });
    if (openers.includes(question) && !next.includes(question)) change(atWindow ? next[0]! : '');
    else setNote(null);
  };
  const handOver = async (how: 'share' | 'copy') => {
    if (!ready) return;
    tick();
    const message = messageFor(question, { card, book, story, webUrl, plugin });
    try {
      if (how === 'share') await share(message);
      else setNote((await copy(message)) ? 'Copied. Paste it into your AI app.' : 'It couldn’t be copied here.');
    } catch {
      setNote(how === 'share' ? 'The share menu didn’t open. Copy the question instead.' : 'It couldn’t be copied here.');
    }
  };

  return (
    <View style={styles.box}>
      <View accessibilityRole="radiogroup" accessibilityLabel="What your AI can see" style={styles.choice}>
        {([[false, 'This idea', 'Any AI app'], [true, 'The whole museum', 'AI with our plugin']] as const).map(([added, name, who]) => (
          <Pressable
            key={name}
            accessibilityRole="radio"
            accessibilityState={{ checked: added === plugin }}
            onPress={() => choose(added)}
            style={[styles.side, added === plugin && styles.chosen]}
          >
            <Body delta={-0.5} style={added === plugin && { color: colors.amber }}>
              {name}
            </Body>
            <Small>{who}</Small>
          </Pressable>
        ))}
      </View>
      <Small>
        {plugin
          ? 'Your AI can search every room, and link you to each idea and room it mentions. This needs the free museum plugin, added once to your AI.'
          : 'Your AI gets this idea, its original words and a link back to it. It can’t see the rest of the museum.'}
      </Small>
      {plugin && <Go quiet label="How to add the plugin" onPress={() => Linking.openURL(PLUGIN_PAGE)} />}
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
  choice: { flexDirection: 'row', gap: 16 },
  side: { flex: 1, minHeight: 56, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  chosen: { borderBottomColor: colors.amber },
  opener: { minHeight: 44, justifyContent: 'center' },
  input: { minHeight: 48, paddingVertical: 12, fontFamily: fonts.text, fontSize: 16.5, lineHeight: 24, color: colors.ivory, borderBottomWidth: 1, borderBottomColor: colors.line },
  ways: { flexDirection: 'row', justifyContent: 'space-between' },
  faint: { color: '#9A8D7D' },
});
