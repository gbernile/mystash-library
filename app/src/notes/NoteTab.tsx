import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '../components/Icon';
import { useLibrary } from '../content/LibraryProvider';
import { copy } from '../guide/handOver';
import { tick } from '../haptics';
import { hashFor } from '../navigation/hash';
import { navigationRef } from '../navigation/routes';
import { colors, fonts, useStage } from '../theme';
import { deviceName, notesUrl } from './device';
import { asText, deliver, EMPTY, FACES, screenName, type Face, type Outbox } from './outbox';

const KEY = 'mystash.notes.v1';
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
    setStep('writing');
    setCopied(null);
    setHere({ screen: screenName(route, (id) => byId.get(id)?.title), place: hashFor(route) || 'entrance' });
  };
  const submit = async () => {
    if (!ready || !here || step === 'sending') return;
    tick();
    const now = new Date();
    const id = `${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    keep({ who: who.trim(), waiting: [...outbox.current.waiting, { id, written: now.toISOString(), ...here, face, text: text.trim() }] });
    setStep('sending');
    setFace('');
    setText('');
    setStep((await send()) ? 'sent' : 'waiting');
  };
  const close = () => setHere(null);

  return (
    <>
      <View pointerEvents="box-none" style={styles.edge}>
        <View pointerEvents="box-none" style={{ width, flex: 1 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Leave a note about this screen" onPress={open} hitSlop={{ left: 12 }} style={({ pressed }) => [styles.tab, pressed && { opacity: 1 }]}>
            <Icon name="note" size={18} />
          </Pressable>
        </View>
      </View>
      <Modal visible={!!here} transparent animationType="slide" onRequestClose={close}>
        <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={styles.over}>
          <Pressable accessibilityLabel="Close the note" onPress={close} style={StyleSheet.absoluteFill} />
          <View style={[styles.sheet, { width, maxHeight: window.height * 0.88 }]}>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 16, gap: 14 }}>
              <Text style={styles.small}>For testers · not part of the museum</Text>
              {step === 'writing' ? (
                <>
                  <Text accessibilityRole="header" style={styles.title}>
                    What do you think of this screen?
                  </Text>
                  <Text style={styles.small}>{here?.screen}</Text>
                  <View accessibilityRole="radiogroup" accessibilityLabel="How it feels" style={styles.faces}>
                    {FACES.map(([key, emoji, label]) => (
                      <Pressable
                        key={key}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: face === key }}
                        accessibilityLabel={label}
                        onPress={() => setFace(face === key ? '' : key)}
                        style={[styles.face, face === key && styles.chosen]}
                      >
                        <Text style={styles.emoji}>{emoji}</Text>
                        <Text style={styles.faceText}>{label}</Text>
                      </Pressable>
                    ))}
                  </View>
                  <TextInput
                    accessibilityLabel="Your note"
                    placeholder="What you liked, what was unclear, what you would change"
                    placeholderTextColor={colors.inkSoft}
                    value={text}
                    onChangeText={setText}
                    multiline
                    maxLength={3000}
                    style={[styles.input, { minHeight: 104 }]}
                  />
                  <TextInput
                    accessibilityLabel="Your name"
                    placeholder="Your name, if you like"
                    placeholderTextColor={colors.inkSoft}
                    value={who}
                    onChangeText={setWho}
                    maxLength={60}
                    style={styles.input}
                  />
                  <Text style={styles.small}>
                    Sends your note, the time, this screen, your screen size, the kind of browser or phone, and your name if you give it. Only the museum’s makers read it. It is
                    deleted when testing ends, or sooner if you ask whoever invited you.
                  </Text>
                  <View style={styles.ways}>
                    <Button label="Cancel" onPress={close} />
                    <Button strong label="Send note" onPress={submit} disabled={!ready} />
                  </View>
                </>
              ) : (
                <>
                  <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.title}>
                    {step === 'sending' ? 'Sending your note…' : step === 'sent' ? 'Thank you. Your note has arrived.' : 'Your note couldn’t be sent from here.'}
                  </Text>
                  {step === 'waiting' && (
                    <Text style={styles.small}>It is saved on this device, and goes out the next time you open the museum with a connection. You can also copy it and send it yourself.</Text>
                  )}
                  {copied && <Text style={styles.small}>{copied}</Text>}
                  <View style={styles.ways}>
                    {step === 'waiting' && (
                      <Button
                        label="Copy it"
                        onPress={async () => setCopied((await copy(asText(outbox.current)).catch(() => false)) ? 'Copied.' : 'It couldn’t be copied here.')}
                      />
                    )}
                    <Button strong label="Back to the museum" onPress={close} />
                  </View>
                </>
              )}
            </ScrollView>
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
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, strong && { backgroundColor: colors.ink }, disabled && { opacity: 0.4 }]}
    >
      <Text style={[styles.buttonText, strong && { color: colors.ivory }]}>{label}</Text>
    </Pressable>
  );
}

const PAPER = '#EFE3CC';

const styles = StyleSheet.create({
  edge: { ...StyleSheet.absoluteFill, alignItems: 'center' },
  tab: {
    position: 'absolute',
    right: 0,
    top: '52%',
    width: 28,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopLeftRadius: 12,
    borderBottomLeftRadius: 12,
    borderWidth: 1,
    borderRightWidth: 0,
    borderColor: colors.line,
    backgroundColor: 'rgba(8,5,4,0.85)',
    opacity: 0.6,
  },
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
  ways: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  button: { minHeight: 48, paddingHorizontal: 20, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontFamily: fonts.text, fontSize: 16.5, color: colors.ink },
});
