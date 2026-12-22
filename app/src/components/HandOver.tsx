import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { canShare, copy, share } from '../guide/handOver';
import { tick } from '../haptics';
import { useProgress } from '../progress/ProgressProvider';
import { colors, fonts } from '../theme';
import { Body, Go, Small } from './ui';

/** What the reader's AI can see: only what the museum hands over, or everything, through the plugin. The app can't tell, so the reader says. */
export function PluginChoice({ handed }: { handed: string }) {
  const { settings, toggleSetting } = useProgress();
  const { plugin } = settings;
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="What your AI can see" style={styles.choice}>
      {([[false, handed, 'Any AI app'], [true, 'The whole museum', 'AI with our plugin']] as const).map(([added, name, who]) => (
        <Pressable
          key={name}
          accessibilityRole="radio"
          accessibilityState={{ checked: added === plugin }}
          onPress={() => {
            if (added === plugin) return;
            tick();
            toggleSetting('plugin');
          }}
          style={[styles.side, added === plugin && styles.chosen]}
        >
          <Body delta={-0.5} style={added === plugin && { color: colors.amber }}>
            {name}
          </Body>
          <Small>{who}</Small>
        </Pressable>
      ))}
    </View>
  );
}

/**
 * Hands a question to the reader's own AI app: a ready-made one, or their own.
 * `filled` starts with the first ready-made question. `messageFor` adds what the AI needs to know.
 */
export function HandOver({ openers, filled, messageFor }: { openers: string[]; filled?: boolean; messageFor: (question: string) => string }) {
  const first = filled ? openers[0]! : '';
  const [question, setQuestion] = useState(first);
  const [note, setNote] = useState<string | null>(null);
  const [offered, setOffered] = useState(openers);
  // A ready-made question may only make sense for the other choice. The reader's own words stay.
  if (offered.join() !== openers.join()) {
    setOffered(openers);
    const gone = offered.includes(question) && !openers.includes(question);
    if (!question || gone) setQuestion(first);
    setNote(gone && !first ? 'That question was for the other choice. Pick a new one.' : null);
  }
  const ready = !!question.trim();

  const change = (text: string) => {
    setQuestion(text);
    setNote(null);
  };
  const handOver = async (how: 'share' | 'copy') => {
    if (!ready) return setNote(openers.length > 1 ? 'Pick a question or write your own first.' : 'Write a question first.');
    tick();
    const message = messageFor(question);
    try {
      if (how === 'share') await share(message);
      else setNote((await copy(message)) ? 'Copied. Paste it into your AI app.' : 'It couldn’t be copied here.');
    } catch {
      setNote(how === 'share' ? 'The share menu didn’t open. Copy the question instead.' : 'It couldn’t be copied here.');
    }
  };

  return (
    <>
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
    </>
  );
}

const styles = StyleSheet.create({
  choice: { flexDirection: 'row', gap: 16 },
  side: { flex: 1, minHeight: 56, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  chosen: { borderBottomColor: colors.amber },
  opener: { minHeight: 44, justifyContent: 'center' },
  input: { minHeight: 48, paddingVertical: 12, fontFamily: fonts.text, fontSize: 16.5, lineHeight: 24, color: colors.ivory, borderBottomWidth: 1, borderBottomColor: colors.line },
  ways: { flexDirection: 'row', justifyContent: 'space-between' },
  faint: { color: '#9A8D7D' },
});
