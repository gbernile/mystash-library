import { useState } from 'react';
import { Linking, Pressable, TextInput, View } from 'react-native';

import { canShare, copy, share } from '../guide/handOver';
import { AI_APPS, linkInto, type AiApp } from '../guide/question';
import { tick } from '../haptics';
import { t } from '../i18n';
import { useProgress } from '../progress/ProgressProvider';
import { colors, fonts, sheet } from '../theme';
import { Body, Go, Small } from './ui';

/** What the reader's AI can see: only what the museum hands over, or everything, through the plugin. The app can't tell, so the reader says. */
export function PluginChoice({ handed }: { handed: string }) {
  const { settings, toggleSetting } = useProgress();
  const { plugin } = settings;
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t('What your AI can see')} style={styles.choice}>
      {([[false, handed, t('Any AI app')], [true, t('The whole museum'), t('AI with our plugin')]] as const).map(([added, name, who]) => (
        <Pressable
          key={name}
          accessibilityRole="radio"
          aria-checked={added === plugin}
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

/** Ways to take a message to the reader's own AI app: copy it, or open the app with it. `missing` says what is still needed first. */
export function Ways({ message, missing }: { message: string; missing?: string }) {
  const [note, setNote] = useState<{ about: string; text: string } | null>(null);
  const say = (text: string) => setNote({ about: message, text });
  const copied = () => copy(message).catch(() => false);
  const given = (way: () => Promise<void>) => () => {
    if (missing) return say(missing);
    tick();
    return way();
  };
  const open = async (app: AiApp) => {
    // Copied as well, in case the app opens empty
    const safe = await copied();
    const { url, filled } = linkInto(app, message);
    const to = { app: app.name };
    say(
      filled
        ? [t('Opening {app} with your question.', to), safe && t('If it comes up empty, paste: the question is copied too.')].filter(Boolean).join(' ')
        : safe
          ? t('Copied. Paste it into {app}.', to)
          : t('It couldn’t be copied here. Select the text and copy it into {app}.', to),
    );
    await Linking.openURL(url).catch(() => say([t('{app} didn’t open.', to), safe && t('Your question is copied, so you can paste it there.')].filter(Boolean).join(' ')));
  };
  const faint = missing ? styles.faint : undefined;
  return (
    <View>
      <Go label={t('Copy for my AI app')} onPress={given(async () => say((await copied()) ? t('Copied. Paste it into your AI app.') : t('It couldn’t be copied here.')))} style={faint} />
      <View style={styles.apps}>
        <Small>{t('Or open it in')}</Small>
        {AI_APPS.map((app) => (
          <Go key={app.name} quiet label={app.name} onPress={given(() => open(app))} style={faint} />
        ))}
        {canShare && <Go quiet label={t('Another app')} onPress={given(() => share(message).catch(() => say(t('The share menu didn’t open. Copy the question instead.'))))} style={faint} />}
      </View>
      {note?.about === message && <Small style={{ color: colors.amber }}>{note.text}</Small>}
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
    setNote(gone && !first ? t('That question was for the other choice. Pick a new one.') : null);
  }

  const change = (text: string) => {
    setQuestion(text);
    setNote(null);
  };

  return (
    <>
      {openers.length > 1 &&
        openers.map((opener) => (
          <Pressable key={opener} accessibilityRole="radio" aria-checked={opener === question} onPress={() => change(opener)} style={styles.opener}>
            <Body delta={-0.5} style={opener === question && { color: colors.amber }}>
              {opener}
            </Body>
          </Pressable>
        ))}
      <TextInput
        accessibilityLabel={t('Your question')}
        placeholder={t('Or ask your own question')}
        placeholderTextColor="#9A8D7D"
        value={question}
        onChangeText={change}
        multiline
        maxLength={500}
        style={styles.input}
      />
      <Ways message={messageFor(question)} missing={question.trim() ? undefined : openers.length > 1 ? t('Pick a question or write your own first.') : t('Write a question first.')} />
      {note && <Small style={{ color: colors.amber }}>{note}</Small>}
    </>
  );
}

const styles = sheet(() => ({
  choice: { flexDirection: 'row', gap: 16 },
  side: { flex: 1, minHeight: 56, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  chosen: { borderBottomColor: colors.amber },
  opener: { minHeight: 44, justifyContent: 'center' },
  input: { minHeight: 48, paddingVertical: 12, fontFamily: fonts.text, fontSize: 16.5, lineHeight: 24, color: colors.ivory, borderBottomWidth: 1, borderBottomColor: colors.line },
  apps: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 20 },
  faint: { color: '#9A8D7D' },
}));
