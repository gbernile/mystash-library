import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useNarrator } from '../audio/NarratorProvider';
import { Icon } from '../components/Icon';
import { useScrollArrows } from '../components/ScrollArrows';
import { useLibrary } from '../content/LibraryProvider';
import { copy } from '../guide/handOver';
import { tick } from '../haptics';
import { t } from '../i18n';
import { hashFor } from '../navigation/hash';
import { navigationRef } from '../navigation/routes';
import { colors, fonts, sheet, useStage } from '../theme';
import { deviceName, notesUrl } from './device';
import { canDictate, useDictation } from './dictation';
import { asText, deliver, EMPTY, FACES, LONGEST, screenName, type Face, type Outbox } from './outbox';

const KEY = 'mystash.notes.v1';
/** Fits in the margin that every screen leaves beside its words. */
const SLIM = 22;
/** On a wide browser window the tab hangs outside the phone-wide column. */
const WIDE = 34;
type Here = { screen: string; place: string };
type Step = 'writing' | 'sending' | 'sent' | 'waiting';

/** For testers: a tab at the side of every screen that takes a note about it. `features.notes` switches it off. */
export function NoteTab() {
  const { byId, catalog } = useLibrary();
  const { width } = useStage();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const outbox = useRef<Outbox>(EMPTY);
  const [here, setHere] = useState<Here | null>(null);
  const [step, setStep] = useState<Step>('writing');
  const [face, setFace] = useState<Face | ''>('');
  const [text, setText] = useState('');
  const [who, setWho] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  const dictation = useDictation(setText);
  const { pause } = useNarrator();
  const outside = window.width >= width + 2 * WIDE;
  const tabWidth = outside ? WIDE : SLIM;
  const ready = !!face || !!text.trim();

  const keep = (next: Outbox) => {
    outbox.current = next;
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  };
  const send = async () => {
    const url = notesUrl(catalog.webUrl);
    const sending = outbox.current;
    if (!url || !sending.waiting.length) return !sending.waiting.length;
    const left = await deliver(sending, url, `${deviceName()}, ${Math.round(window.width)} × ${Math.round(window.height)}`);
    const gone = new Set(sending.waiting.filter((note) => !left.includes(note)).map((note) => note.id));
    keep({ ...outbox.current, waiting: outbox.current.waiting.filter((note) => !gone.has(note.id)) });
    return !left.length;
  };

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((saved) => {
        if (!saved) return;
        outbox.current = { ...EMPTY, ...JSON.parse(saved) };
        setWho(outbox.current.who);
        // Notes the tester sent while offline
        void send();
      })
      .catch(() => {});
    // Once, when the museum opens
  }, []);

  const open = () => {
    const route = navigationRef.getCurrentRoute();
    if (!route) return;
    tick();
    pause(); // The audio guide shouldn't talk over the tester
    setStep('writing');
    setCopied(null);
    setHere({ screen: screenName(route, (id) => byId.get(id)?.title), place: hashFor(route) || 'entrance' });
  };
  const submit = async () => {
    if (!ready || !here || step === 'sending') return;
    tick();
    dictation.stop();
    const now = new Date();
    const id = `${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    keep({ who: who.trim(), waiting: [...outbox.current.waiting, { id, written: now.toISOString(), ...here, face, text: text.trim() }] });
    setStep('sending');
    setFace('');
    setText('');
    setStep((await send()) ? 'sent' : 'waiting');
  };
  const close = () => {
    dictation.stop();
    setHere(null);
  };
  const { watch, arrows } = useScrollArrows();
  const speak = () => {
    tick();
    if (dictation.listening) dictation.stop();
    else dictation.start(text);
  };

  return (
    <>
      <View pointerEvents="box-none" style={styles.edge}>
        <View pointerEvents="box-none" style={{ width, flex: 1 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('Leave a note about this screen')} onPress={open} hitSlop={{ left: 12 }} style={({ pressed }) => [styles.tab, { width: tabWidth }, outside && styles.outside, pressed && { opacity: 0.7 }]}>
            <Icon name="note" size={outside ? 22 : 18} color={colors.ink} />
            <View style={styles.sideways}>
              <Text style={styles.tabText}>{t('Note')}</Text>
            </View>
          </Pressable>
        </View>
      </View>
      <Modal visible={!!here} transparent animationType="slide" onRequestClose={close}>
        <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={styles.over}>
          <Pressable accessibilityLabel={t('Close the note')} onPress={close} style={StyleSheet.absoluteFill} />
          <View style={[styles.sheet, { width, maxHeight: window.height * 0.88 }]}>
            <ScrollView {...watch} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 16, gap: 14 }}>
              <Text style={styles.small}>{t('For testers · not part of the museum')}</Text>
              {step === 'writing' ? (
                <>
                  <Text accessibilityRole="header" style={styles.title}>
                    {t('What do you think of this screen?')}
                  </Text>
                  <Text style={styles.small}>{here?.screen}</Text>
                  <View accessibilityRole="radiogroup" accessibilityLabel={t('How it feels')} style={styles.faces}>
                    {FACES.map(([key, emoji, label]) => (
                      <Pressable
                        key={key}
                        accessibilityRole="radio"
                        aria-checked={face === key}
                        accessibilityLabel={t(label)}
                        onPress={() => setFace(face === key ? '' : key)}
                        style={[styles.face, face === key && styles.chosen]}
                      >
                        <Text style={styles.emoji}>{emoji}</Text>
                        <Text style={styles.faceText}>{t(label)}</Text>
                      </Pressable>
                    ))}
                  </View>
                  <TextInput
                    accessibilityLabel={t('Your note')}
                    placeholder={t('What you liked, what was unclear, what you would change')}
                    placeholderTextColor={colors.inkSoft}
                    value={text}
                    onChangeText={(typed) => {
                      dictation.stop();
                      setText(typed);
                    }}
                    multiline
                    maxLength={LONGEST}
                    style={[styles.input, { minHeight: 104 }]}
                  />
                  {canDictate && (
                    <Pressable accessibilityRole="button" onPress={speak} style={[styles.speak, dictation.listening && styles.hearing]}>
                      <Icon name="mic" size={22} color={dictation.listening ? colors.ivory : colors.ink} />
                      <Text style={[styles.buttonText, dictation.listening && { color: colors.ivory }]}>{dictation.listening ? t('Listening. Tap to stop') : t('Say it instead')}</Text>
                    </Pressable>
                  )}
                  {dictation.problem && (
                    <Text accessibilityLiveRegion="polite" style={[styles.small, { color: colors.stamp }]}>
                      {dictation.problem}
                    </Text>
                  )}
                  <TextInput
                    accessibilityLabel={t('Your name')}
                    placeholder={t('Your name, if you like')}
                    placeholderTextColor={colors.inkSoft}
                    value={who}
                    onChangeText={setWho}
                    maxLength={60}
                    style={styles.input}
                  />
                  <Text style={styles.small}>
                    {t('Sends your note, the time, this screen, your screen size, the kind of browser or phone, and your name if you give it. Only the museum’s makers read it. It is deleted when testing ends, or sooner if you ask whoever invited you.')}
                    {canDictate && ` ${t('If you speak, your browser turns it into text, often with its maker’s online service. We get only the text.')}`}
                  </Text>
                  <View style={styles.ways}>
                    <Button label={t('Cancel')} onPress={close} />
                    <Button strong label={t('Send note')} onPress={submit} disabled={!ready} />
                  </View>
                </>
              ) : (
                <>
                  <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.title}>
                    {step === 'sending' ? t('Sending your note…') : step === 'sent' ? t('Thank you. Your note has arrived.') : t('Your note couldn’t be sent from here.')}
                  </Text>
                  {step === 'waiting' && (
                    <Text style={styles.small}>{t('It is saved on this device, and goes out the next time you open the museum with a connection. You can also copy it and send it yourself.')}</Text>
                  )}
                  {copied && <Text style={styles.small}>{copied}</Text>}
                  <View style={styles.ways}>
                    {step === 'waiting' && (
                      <Button
                        label={t('Copy it')}
                        onPress={async () => setCopied((await copy(asText(outbox.current)).catch(() => false)) ? t('Copied.') : t('It couldn’t be copied here.'))}
                      />
                    )}
                    <Button strong label={t('Back to the museum')} onPress={close} />
                  </View>
                </>
              )}
            </ScrollView>
            {arrows}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

function Button({ label, onPress, strong, disabled }: { label: string; onPress: () => void; strong?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, strong && { backgroundColor: colors.ink }, disabled && { opacity: 0.4 }]}
    >
      <Text style={[styles.buttonText, strong && { color: colors.ivory }]}>{label}</Text>
    </Pressable>
  );
}

const PAPER = '#EFE3CC';

const styles = sheet(() => ({
  edge: { ...StyleSheet.absoluteFill, alignItems: 'center' },
  tab: {
    position: 'absolute',
    right: 0,
    // Clear of the arrows, buttons and words of every screen that doesn't scroll
    top: '60%',
    height: 92,
    gap: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopLeftRadius: 10,
    borderBottomLeftRadius: 10,
    backgroundColor: colors.amber,
    boxShadow: '0 0 10px rgba(8,5,4,0.6)',
  },
  outside: { right: -WIDE, borderTopLeftRadius: 0, borderBottomLeftRadius: 0, borderTopRightRadius: 12, borderBottomRightRadius: 12 },
  sideways: { width: SLIM, height: 44, alignItems: 'center', justifyContent: 'center' },
  tabText: { width: 44, fontFamily: fonts.text, fontSize: 16, lineHeight: 20, color: colors.ink, textAlign: 'center', transform: [{ rotate: '-90deg' }] },
  over: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: 'rgba(8,5,4,0.6)' },
  sheet: { backgroundColor: PAPER, borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  title: { fontFamily: fonts.display, fontSize: 28, lineHeight: 32, color: colors.ink },
  small: { fontFamily: fonts.text, fontSize: 13.5, lineHeight: 20, color: colors.inkSoft },
  faces: { flexDirection: 'row', gap: 6 },
  face: { flex: 1, minHeight: 72, alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderWidth: 1.5, borderColor: 'transparent' },
  chosen: { borderColor: colors.ink, backgroundColor: 'rgba(43,29,20,0.08)' },
  emoji: { fontSize: 28, lineHeight: 36 },
  faceText: { fontFamily: fonts.text, fontSize: 12, lineHeight: 16, color: colors.ink, textAlign: 'center' },
  input: {
    minHeight: 48,
    padding: 12,
    fontFamily: fonts.text,
    fontSize: 16.5,
    lineHeight: 24,
    color: colors.ink,
    borderWidth: 1,
    borderColor: 'rgba(43,29,20,0.35)',
    borderRadius: 8,
    textAlignVertical: 'top',
  },
  speak: { minHeight: 48, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 24, borderWidth: 1.5, borderColor: colors.ink },
  hearing: { backgroundColor: colors.stamp, borderColor: colors.stamp },
  ways: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  button: { minHeight: 48, paddingHorizontal: 20, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontFamily: fonts.text, fontSize: 16.5, color: colors.ink },
}));
