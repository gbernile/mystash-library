import type { StaticScreenProps } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Artwork } from '../components/Artwork';
import { Care } from '../components/Care';
import { NotHere } from '../components/NotHere';
import { useScrollArrows } from '../components/ScrollArrows';
import { BackButton, Body, DimPage, Fold, Go, PlanButton, Small, Stage, Title, TopBar } from '../components/ui';
import { asBook, type VisitorIdea } from '../content/contributions';
import { useLibrary } from '../content/LibraryProvider';
import { LONGEST, missing, type Draft, type Sent } from '../contribute/draft';
import { canContribute, useContributions } from '../contribute/useContributions';
import { tick } from '../haptics';
import { mayNeedHelp } from '../matcher/given';
import { useNav, type Routes } from '../navigation/routes';
import { ROOM_NAMES } from '../rooms';
import { colors, fonts, useStage } from '../theme';

const FAILED = 'It couldn’t be sent from here. Your words are safe on this device. Check your connection and try again.';

/** The ideas by visitors that the museum chose. */
export function WallScreen() {
  const nav = useNav();
  const { visitorIdeas } = useLibrary();
  return (
    <DimPage title="Visitors’ wall">
      <Body style={{ marginBottom: 26 }}>
        {visitorIdeas.length ? 'Ideas by people who came to look, and had one of their own.' : 'This wall is for ideas by visitors. Nothing hangs here yet, so the first one could be yours.'}
      </Body>
      {visitorIdeas.map((idea) => (
        <Pressable key={idea.id} accessibilityRole="button" onPress={() => nav.navigate('VisitorIdea', { id: idea.id })} style={styles.work}>
          <View style={styles.frame}>
            <Artwork book={asBook(idea)} style={styles.picture} />
          </View>
          <Text style={styles.name}>{idea.headline}</Text>
          <Small style={{ color: colors.amber }}>{idea.name}</Small>
        </Pressable>
      ))}
      <Go label="Become a museum contributor" onPress={() => nav.navigate('Contribute')} />
    </DimPage>
  );
}

export function VisitorIdeaScreen({ route }: StaticScreenProps<Routes['VisitorIdea']>) {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { height } = useStage();
  const { watch, arrows } = useScrollArrows();
  const { visitorIdeas, byId } = useLibrary();
  const idea = visitorIdeas.find(({ id }) => id === route.params.id);
  if (!idea) {
    return (
      <NotHere title="This place on the wall is empty" line="The idea that hung here may have been taken down.">
        <Go label="To the visitors’ wall" onPress={() => nav.navigate('Wall', undefined, { pop: true })} />
      </NotHere>
    );
  }
  const book = idea.book ? byId.get(idea.book) : undefined;
  return (
    <Stage>
      <ScrollView {...watch} contentContainerStyle={{ paddingBottom: insets.bottom + 26 }}>
        <View style={{ height: Math.max(330, height * 0.56) }}>
          <Artwork book={asBook(idea)} style={StyleSheet.absoluteFill} />
          <LinearGradient colors={['rgba(8,5,4,0.3)', 'rgba(8,5,4,0)', 'rgba(8,5,4,0)', colors.night]} locations={[0, 0.22, 0.45, 0.99]} style={StyleSheet.absoluteFill} />
        </View>
        <View style={styles.idea}>
          <Title style={{ fontSize: 43, lineHeight: 44 }}>{idea.headline}</Title>
          <View>
            <Small>An idea by {idea.name}</Small>
            <Small style={{ color: colors.amber }}>Museum contributor</Small>
          </View>
          <Body>{idea.insight}</Body>
          {idea.takeaway && <Body style={styles.takeaway}>{idea.takeaway}</Body>}
          <View>
            {(idea.spark || book) && (
              <Fold title="Where it came from">
                {idea.spark && <Body delta={-0.5}>{idea.spark}</Body>}
                {book && <Go label={`See the ideas from ${book.shortTitle}`} onPress={() => nav.navigate('Ideas', { bookId: book.id })} />}
              </Fold>
            )}
            {idea.art && (
              <Fold title="About the picture">
                <Body delta={-0.5}>
                  {idea.art.title}. {idea.art.artist}, {idea.art.date}. {idea.art.source}.
                </Body>
              </Fold>
            )}
            <View style={styles.ends}>
              <Go quiet label={`Go into ${idea.room}`} onPress={() => nav.navigate('Room', { room: idea.room })} />
              <Go label="Send in your own" onPress={() => nav.navigate('Contribute')} />
            </View>
          </View>
        </View>
      </ScrollView>
      {arrows}
      <TopBar>
        <BackButton dark />
        <PlanButton />
      </TopBar>
    </Stage>
  );
}

function Field({ label, hint, longest, style, ...input }: { label: string; hint?: string; longest: number } & TextInputProps) {
  const left = longest - (input.value?.length ?? 0);
  return (
    <View style={{ gap: 6 }}>
      <Body>{label}</Body>
      {hint && <Small>{hint}</Small>}
      <TextInput accessibilityLabel={label} maxLength={longest} placeholderTextColor="#9A8D7D" {...input} style={[styles.input, style]} />
      {left < longest * 0.15 && <Small>{left} characters left</Small>}
    </View>
  );
}

/** Become a museum contributor: a visitor writes an idea, and the museum decides whether it hangs. */
export function ContributeScreen() {
  const nav = useNav();
  const { visitorIdeas } = useLibrary();
  const { draft, sent, write, send, withdraw } = useContributions();
  const [agreed, setAgreed] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [step, setStep] = useState<'writing' | 'sending' | 'thanks'>('writing');
  const [careful, setCareful] = useState(false);

  const field = (name: keyof typeof LONGEST) => ({
    longest: LONGEST[name],
    value: draft[name],
    onChangeText: (text: string) => {
      setNote(null);
      write({ [name]: text } as Partial<Draft>);
    },
  });
  const submit = async () => {
    if (step === 'sending') return;
    const first = missing(draft, agreed);
    if (first) return setNote(first);
    tick();
    setNote(null);
    setStep('sending');
    setCareful(mayNeedHelp([draft.headline, draft.insight, draft.takeaway, draft.spark].join('\n')));
    const answer = await send();
    setStep(answer === 'arrived' ? 'thanks' : 'writing');
    if (answer === 'arrived') setAgreed(false);
    else setNote(answer === 'enough' ? 'That’s enough ideas for today. This one is saved on your device, so you can send it tomorrow.' : FAILED);
  };

  if (!canContribute) {
    return (
      <DimPage title="Become a museum contributor">
        <Body>Sending in an idea works in the web version for now: museum.continuami.com</Body>
      </DimPage>
    );
  }
  const mine = <Mine sent={sent} hung={visitorIdeas} withdraw={withdraw} />;
  if (step === 'thanks') {
    return (
      <DimPage key="thanks" title="Thank you">
        <View style={{ gap: 14 }}>
          {careful && <Care />}
          <Body accessibilityLiveRegion="polite">Your idea has reached the museum. We read every one, and choose the few that will hang.</Body>
          <Body>If yours is chosen, it gets a painting and a place on the visitors’ wall, with your name on the label. Come back to this page on this device to see what became of it.</Body>
          <Go label="Write another" onPress={() => setStep('writing')} />
          <Go quiet label="To the visitors’ wall" onPress={() => nav.navigate('Wall', undefined, { pop: true })} />
          {mine}
        </View>
      </DimPage>
    );
  }
  return (
    <DimPage key="writing" title="Become a museum contributor">
      <View style={{ gap: 22 }}>
        <Body>Every idea in this museum was once new to someone. Send in one of yours. The best are hung on the visitors’ wall, each with a painting and its author’s name on the label.</Body>
        {mine}
        <Field label="The headline" hint="Your idea in one line." placeholder="Such as: Ask before you help" {...field('headline')} />
        <Field label="The idea" hint="What is it, and why does it matter? Use your own words, not a quotation." multiline style={{ minHeight: 170 }} {...field('insight')} />
        <Field label="Something to try" hint="One small thing a reader could do today. You can leave this out." multiline style={{ minHeight: 84 }} {...field('takeaway')} />
        <View style={{ gap: 10 }}>
          <Body>The room it belongs in</Body>
          <View accessibilityRole="radiogroup" accessibilityLabel="The room it belongs in" style={styles.rooms}>
            {ROOM_NAMES.map((room) => {
              const chosen = draft.room === room;
              return (
                <Pressable
                  key={room}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: chosen }}
                  onPress={() => {
                    setNote(null);
                    write({ room: chosen ? '' : room });
                  }}
                  style={[styles.room, chosen && styles.chosen]}
                >
                  <Text style={[styles.roomText, chosen && { color: colors.ink }]}>{room}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <Field label="What set it off?" hint="A book, a talk, something that happened. You can leave this out." {...field('spark')} />
        <Field label="The name on the label" hint="Everyone will see it. A first name or a pen name is fine." autoComplete="name" {...field('name')} />
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: agreed }}
          onPress={() => {
            setNote(null);
            setAgreed(!agreed);
          }}
          style={styles.agree}
        >
          <View style={[styles.box, agreed && { backgroundColor: colors.amber }]}>{agreed && <Text style={styles.check}>✓</Text>}</View>
          <Body style={{ flex: 1 }} delta={-1.5}>
            I wrote this myself, I’m 16 or older, and the museum may show it with my name, on its website and in its app, free of charge. It stays mine, and I can take it back.
          </Body>
        </Pressable>
        <View>
          <Go label={step === 'sending' ? 'Sending…' : 'Send my idea'} onPress={submit} />
          {note && (
            <Small accessibilityLiveRegion="polite" style={{ color: colors.amber }}>
              {note}
            </Small>
          )}
        </View>
        <Small>
          Only the museum’s makers read what you send. They may correct the spelling or shorten it, and never change what it means. An idea that isn’t chosen is deleted after six months at the latest. The museum doesn’t ask for your address, so it can’t write back: this device remembers what you sent.
        </Small>
      </View>
    </DimPage>
  );
}

/** What became of the ideas sent from this device. */
function Mine({ sent, hung, withdraw }: { sent: Sent[]; hung: VisitorIdea[]; withdraw: (idea: Sent) => Promise<unknown> }) {
  const nav = useNav();
  const [asking, setAsking] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  if (!sent.length) return null;
  return (
    <View>
      <Title style={styles.sub}>Your ideas</Title>
      {sent.map((idea) => {
        const place = hung.find(({ ref }) => ref === idea.ref);
        return (
          <View key={idea.ref} style={styles.mine}>
            <Text style={styles.name}>{idea.headline}</Text>
            <Small style={{ color: colors.amber }}>{place ? 'It hangs on the visitors’ wall' : 'Sent, and waiting to be chosen'}</Small>
            {asking === idea.ref ? (
              <Animated.View entering={FadeIn.duration(250)}>
                <Small>{place ? 'It will be taken off the wall, usually within a few days.' : 'The museum will delete it.'}</Small>
                <View style={styles.two}>
                  <Go
                    label="Take it back"
                    onPress={async () => {
                      setFailed((await withdraw(idea)) !== 'arrived');
                      setAsking(null);
                    }}
                  />
                  <Go quiet label="Leave it" onPress={() => setAsking(null)} />
                </View>
              </Animated.View>
            ) : (
              <View style={styles.two}>
                {place && <Go label="See it" onPress={() => nav.navigate('VisitorIdea', { id: place.id })} />}
                <Go quiet label="Take it back" onPress={() => setAsking(idea.ref)} />
              </View>
            )}
          </View>
        );
      })}
      {failed && <Small style={{ color: colors.amber }}>That didn’t work. Check your connection and try again.</Small>}
    </View>
  );
}

const styles = StyleSheet.create({
  work: { marginBottom: 34, gap: 4 },
  frame: { borderWidth: 7, borderColor: '#8A6A3B', marginBottom: 12, boxShadow: '0 10px 24px rgba(0,0,0,0.6)' },
  picture: { width: '100%', aspectRatio: 1.25 },
  name: { fontFamily: fonts.display, fontSize: 25, lineHeight: 28, color: colors.ivory },
  idea: { marginTop: -74, paddingHorizontal: 28, gap: 18 },
  takeaway: { fontFamily: fonts.italic, color: colors.amber },
  ends: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10 },
  input: { minHeight: 50, padding: 12, fontFamily: fonts.text, fontSize: 16.5, lineHeight: 25, color: colors.ivory, borderWidth: 1, borderColor: colors.line, backgroundColor: 'rgba(8,5,4,0.45)', textAlignVertical: 'top' },
  rooms: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  room: { minHeight: 44, paddingHorizontal: 16, justifyContent: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: 22, backgroundColor: 'rgba(8,5,4,0.45)' },
  chosen: { backgroundColor: colors.amber, borderColor: colors.amber },
  roomText: { fontFamily: fonts.text, fontSize: 16, color: colors.ivory },
  agree: { flexDirection: 'row', gap: 14, alignItems: 'flex-start', minHeight: 44 },
  box: { width: 26, height: 26, marginTop: 2, borderWidth: 1.5, borderColor: colors.amber, alignItems: 'center', justifyContent: 'center' },
  check: { fontSize: 17, lineHeight: 21, color: colors.ink },
  sub: { fontSize: 29, lineHeight: 33, marginBottom: 12 },
  mine: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12, paddingBottom: 4, gap: 2 },
  two: { flexDirection: 'row', justifyContent: 'space-between' },
});
