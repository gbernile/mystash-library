import type { StaticScreenProps } from '@react-navigation/native';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { PluginChoice, Ways } from '../components/HandOver';
import { Plaque } from '../components/Plaque';
import { Body, DimPage, Go, Small, Title } from '../components/ui';
import { bookIdOf } from '../content/library';
import { useLibrary } from '../content/LibraryProvider';
import type { Card } from '../content/types';
import { useDeck } from '../content/useDeck';
import { classicMessage, LAST_DEATH, LAST_EDITION, LONGEST, LONGEST_OFFER, missing, missingOffer, readAnswer, ROOM_NAMES, samePassage, type Answer, type Classic } from '../contribute/draft';
import { canContribute, useContributions } from '../contribute/useContributions';
import { tick } from '../haptics';
import { phrase, plural, t } from '../i18n';
import { useNav, type Routes } from '../navigation/routes';
import { useProgress } from '../progress/ProgressProvider';
import { useStories } from '../sources/StoriesProvider';
import { colors, fonts, sheet, useStage } from '../theme';

const FAILED = phrase('It couldn’t be sent from here. Your words are safe on this device. Check your connection and try again.');
const ENOUGH = phrase('That’s enough for today. This one is saved on your device, so you can send it tomorrow.');
const KEEPING = phrase(
  'Only the museum’s makers read what you send. What isn’t chosen is deleted after six months at the latest. The museum doesn’t ask for your address, so it can’t write back. Your own copy stays in your private collection, on this device only.',
);

function Field({ label, hint, longest, style, ...input }: { label: string; hint?: string; longest: number } & TextInputProps) {
  const left = longest - (input.value?.length ?? 0);
  return (
    <View style={{ gap: 6 }}>
      <Body>{label}</Body>
      {hint && <Small>{hint}</Small>}
      <TextInput accessibilityLabel={label} maxLength={longest} placeholderTextColor="#9A8D7D" {...input} style={[styles.input, input.multiline && { minHeight: 110 }, style]} />
      {left < longest * 0.1 && <Small>{plural(left, '{n} characters left', '{n} characters left')}</Small>}
    </View>
  );
}

function Agree({ agreed, toggle, children }: { agreed: boolean; toggle: () => void; children: ReactNode }) {
  return (
    <Pressable accessibilityRole="checkbox" aria-checked={agreed} onPress={toggle} style={styles.agree}>
      <View style={[styles.box, agreed && { backgroundColor: colors.amber }]}>{agreed && <Text style={styles.check}>✓</Text>}</View>
      <Body style={{ flex: 1 }} delta={-1.5}>
        {children}
      </Body>
    </Pressable>
  );
}

const Part = ({ n, title }: { n: number; title: string }) => (
  <View style={styles.part}>
    <Text style={styles.number}>{n}</Text>
    <Title style={styles.sub}>{title}</Title>
  </View>
);

/** Sends something once, and says what is missing or went wrong. */
function useSending() {
  const [step, setStep] = useState<'writing' | 'sending' | 'thanks'>('writing');
  const [note, setNote] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const send = async (problem: () => Promise<string | null> | string | null, way: () => Promise<Answer>) => {
    if (step === 'sending') return;
    setNote(null);
    const first = await problem();
    if (first) return setNote(first);
    tick();
    setStep('sending');
    const answer = await way();
    setStep(answer === 'arrived' ? 'thanks' : 'writing');
    if (answer === 'arrived') setAgreed(false);
    else setNote(t(answer === 'enough' ? ENOUGH : FAILED));
  };
  return { step, setStep, note, setNote, agreed, setAgreed, send };
}

function Thanks({ line, name, again }: { line: string; name: string; again: () => void }) {
  const nav = useNav();
  const { width } = useStage();
  return (
    <DimPage key="thanks" title={t('Thank you')}>
      <View style={{ gap: 14 }}>
        <Body accessibilityLiveRegion="polite">{line}</Body>
        <Body>{t('It hangs in your private collection now, on this device. Until the museum chooses it, only you can see it there.')}</Body>
        <View style={{ marginHorizontal: -24, marginVertical: 8 }}>
          <Plaque name={name} thanks={t('With the museum’s thanks')} width={width} />
        </View>
        <Go label={t('See it in your private collection')} onPress={() => nav.navigate('Bring')} />
        <Go quiet label={t('Bring another')} onPress={again} />
        <Go quiet label={t('Back to the reception')} onPress={() => nav.navigate('Reception', undefined, { pop: true })} />
      </View>
    </DimPage>
  );
}

const OnlyWeb = ({ title }: { title: string }) => (
  <DimPage title={title}>
    <Body>{t('Contributing works in the web version for now: museum.continuami.com')}</Body>
  </DimPage>
);

/** Bring a classic idea: the visitor's own AI prepares the card, the visitor corrects it, and the museum checks and chooses. */
export function ClassicScreen() {
  const nav = useNav();
  const { width } = useStage();
  const { books, catalog, getDeck } = useLibrary();
  const { settings } = useProgress();
  const { idea, write, send } = useContributions();
  const { step, setStep, note, setNote, agreed, setAgreed, send: submit } = useSending();
  const [wish, setWish] = useState('');
  const [answer, setAnswer] = useState('');
  const [byHand, setByHand] = useState(false);
  const [unread, setUnread] = useState(false);
  const [twin, setTwin] = useState<Card | null>(null);
  if (!canContribute) return <OnlyWeb title={t('Bring a classic idea')} />;
  if (step === 'thanks') {
    return (
      <Thanks
        name={idea.name}
        line={t('Your idea has reached the museum. We check the quotation against the book, word by word, and hold the card to the same rules as our own. If it’s chosen, it gets a painting, and a plaque with your name.')}
        again={() => {
          setWish('');
          setAnswer('');
          setByHand(false);
          setStep('writing');
        }}
      />
    );
  }

  const field = (name: keyof Classic) => ({
    longest: LONGEST[name],
    value: idea[name],
    onChangeText: (text: string) => {
      setNote(null);
      setTwin(null);
      write({ [name]: text });
    },
  });
  const read = (text: string) => {
    setAnswer(text);
    const card = readAnswer(text);
    const enough = !!card.headline && !!card.quote;
    setUnread(!!text.trim() && !enough);
    if (enough) {
      tick();
      write(card);
      setNote(null);
      setTwin(null);
    }
  };
  /** The museum may already have this passage. Only books by the same author need a look. */
  const problem = async () => {
    const first = missing(idea, agreed);
    if (first) return first;
    const family = idea.author.trim().toLowerCase().split(/\s+/).pop()!;
    const decks = await Promise.all(books.filter(({ author, english }) => [author, english?.author ?? ''].some((name) => name.toLowerCase().includes(family))).map(({ id }) => getDeck(id).catch(() => [])));
    const same = samePassage(idea.quote, decks.flat());
    setTwin(same ?? null);
    return same ? t('The museum already has an idea on this passage. Choose another passage, even from the same book.') : null;
  };

  const started = byHand || !!idea.headline || !!idea.quote || !!idea.author;
  return (
    <DimPage key="writing" title={t('Bring a classic idea')}>
      <View style={{ gap: 20 }}>
        <Body>
          {t('Any author who died before {death}, in any edition published before {edition}. It needs what every idea here has: the author’s exact words, where they stand, and why they matter today.', {
            death: LAST_DEATH + 1,
            edition: LAST_EDITION + 1,
          })}
        </Body>
        <Part n={1} title={t('Prepare it with your AI')} />
        <Field label={t('What do you have in mind?')} hint={t('An author, a book, or a passage you love.')} placeholder={t('Such as: Montaigne on friendship')} longest={400} value={wish} onChangeText={setWish} multiline style={{ minHeight: 76 }} />
        <View style={{ gap: 10 }}>
          <PluginChoice handed={t('Only my request')} />
          <Ways message={classicMessage(wish, settings.plugin, catalog.webUrl)} missing={wish.trim() ? undefined : t('Say first what you have in mind.')} />
        </View>
        <Part n={2} title={t('Paste its answer')} />
        <View style={{ gap: 6 }}>
          <TextInput accessibilityLabel={t('Your AI’s answer')} placeholder={t('Paste the whole answer here, and it fills the card')} placeholderTextColor="#9A8D7D" value={answer} onChangeText={read} multiline style={[styles.input, { minHeight: 92, maxHeight: 200 }]} />
          {unread && <Small style={{ color: colors.amber }}>{t('This doesn’t look like a finished card. Ask your AI to answer with exactly the lines you gave it, or fill the card in yourself.')}</Small>}
          {!started && <Go quiet label={t('Fill it in myself')} onPress={() => setByHand(true)} />}
        </View>
        {started && (
          <Animated.View entering={FadeIn.duration(350)} style={{ gap: 20 }}>
            <Part n={3} title={t('Check the card')} />
            <Small>{t('An AI can invent a quotation. Open the link, and make sure the words are really there.')}</Small>
            <Field label={t('The idea in one line')} placeholder={t('Such as: Ask before you help')} {...field('headline')} />
            <Field label={t('What it means')} hint={t('Two to four sentences, in plain words.')} multiline {...field('insight')} />
            <View style={styles.pair}>
              <View style={{ flex: 1.7 }}>
                <Field label={t('Author')} {...field('author')} />
              </View>
              <View style={{ flex: 1 }}>
                <Field label={t('Died in')} {...field('died')} />
              </View>
            </View>
            <Field label={t('Book')} {...field('work')} />
            <View style={styles.pair}>
              <View style={{ flex: 1.7 }}>
                <Field label={t('Edition')} placeholder={t('Translator, publisher')} {...field('edition')} />
              </View>
              <View style={{ flex: 1 }}>
                <Field label={t('Published')} {...field('year')} />
              </View>
            </View>
            <Field label={t('The author’s exact words')} multiline style={{ fontFamily: fonts.italic }} {...field('quote')} />
            <Field label={t('Where in the book')} placeholder={t('Such as: Book 4, chapter 3')} {...field('place')} />
            <Field label={t('A link to that page')} placeholder="https://" autoCapitalize="none" autoCorrect={false} inputMode="url" {...field('link')} />
            <Field label={t('Why it matters today')} multiline style={{ minHeight: 170 }} {...field('today')} />
            <Field label={t('Something to try')} multiline style={{ minHeight: 76 }} {...field('takeaway')} />
            <Field label={t('A question about it')} {...field('question')} />
            <Field label={t('The right answer')} {...field('right')} />
            <Field label={t('A wrong answer')} {...field('wrong1')} />
            <Field label={t('Another wrong answer')} {...field('wrong2')} />
            <View style={{ gap: 10 }}>
              <Body>{t('The room it belongs in')}</Body>
              <View accessibilityRole="radiogroup" accessibilityLabel={t('The room it belongs in')} style={styles.rooms}>
                {ROOM_NAMES.map((room) => {
                  const chosen = idea.room === room;
                  return (
                    <Pressable
                      key={room}
                      accessibilityRole="radio"
                      aria-checked={chosen}
                      onPress={() => {
                        setNote(null);
                        write({ room: chosen ? '' : room });
                      }}
                      style={[styles.room, chosen && styles.chosen]}
                    >
                      <Text style={[styles.roomText, chosen && { color: colors.ink }]}>{t(room)}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <Part n={4} title={t('Your plaque')} />
            <Field label={t('The name on it')} hint={t('Everyone will see it. A first name or a pen name is fine.')} autoComplete="name" {...field('name')} />
            <View style={{ marginHorizontal: -24 }}>
              <Plaque name={idea.name.trim() || t('Your name here')} thanks={idea.author.trim() ? t('Who brought us {author}’s words', { author: idea.author.trim() }) : t('With the museum’s thanks')} width={width} />
            </View>
            <Agree
              agreed={agreed}
              toggle={() => {
                setNote(null);
                setAgreed(!agreed);
              }}
            >
              {t('I’ve checked the quotation. I’m 16 or older. The museum may correct and shorten what I send, and show it with this name on its website and in its app, free of charge. I can take it back.')}
            </Agree>
            <View>
              <Go label={step === 'sending' ? t('Sending…') : t('Send it to the museum')} onPress={() => submit(problem, send)} />
              {note && (
                <Small accessibilityLiveRegion="polite" style={{ color: colors.amber }}>
                  {note}
                </Small>
              )}
              {twin && <Go label={t('See “{title}”', { title: twin.headline })} onPress={() => nav.navigate('Idea', { id: twin.id, walk: 'book' })} />}
            </View>
            <Small>{t(KEEPING)}</Small>
          </Animated.View>
        )}
      </View>
    </DimPage>
  );
}

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]!;

/** Offer a news story for an idea whose window is dark. */
export function OfferStoryScreen({ route }: StaticScreenProps<Routes['OfferStory']>) {
  const nav = useNav();
  const { offer, writeOffer, sendOffer } = useContributions();
  const { step, setStep, note, setNote, agreed, setAgreed, send } = useSending();
  const { ready, windowFor } = useStories();
  const id = route.params?.id;
  const { cards, loading } = useDeck(id ? bookIdOf(id) : '');
  const card = id ? cards.find((c) => c.id === id) : undefined;
  if (!canContribute) return <OnlyWeb title={t('A story for a dark window')} />;
  if (step === 'thanks') {
    return (
      <Thanks
        name={offer.name}
        line={t('Your story has reached the museum. It goes through the same check as all our news: a trusted source, a calm subject, and a true fit. If it passes, the window opens, with your name beside it.')}
        again={() => {
          setStep('writing');
          nav.setParams({ id: undefined } as never);
        }}
      />
    );
  }
  const words = (name: 'link' | 'why' | 'name') => ({
    longest: LONGEST_OFFER[name],
    value: offer[name],
    onChangeText: (text: string) => {
      setNote(null);
      writeOffer({ [name]: text });
    },
  });
  const state = card && ready ? windowFor(card).state : undefined;
  return (
    <DimPage key="writing" title={t('A story for a dark window')}>
      <View style={{ gap: 20 }}>
        <Body>{t('Some ideas have no story beside them yet. If you’ve read one that fits, send its link, and the window may open.')}</Body>
        {!id ? (
          <Choose />
        ) : state === 'dark' && card ? (
          <>
            <View style={styles.about}>
              <Small>{t('The idea')}</Small>
              <Text style={styles.headline}>{card.headline}</Text>
              <Small>
                {card.author}, {card.book}
              </Small>
              <Body delta={-0.5} style={{ color: colors.amber, marginTop: 6 }}>
                {card.bridgePrompt}
              </Body>
              <Go quiet label={t('Choose another idea')} onPress={() => nav.setParams({ id: undefined } as never)} />
            </View>
            <Field label={t('The story’s link')} hint={t('From a trusted news source, free to read, and no older than two months. No party politics, violence or tragedy: the window is a calm place.')} placeholder="https://" autoCapitalize="none" autoCorrect={false} inputMode="url" {...words('link')} />
            <Field label={t('How do they meet?')} hint={t('One or two sentences.')} multiline {...words('why')} />
            <Field label={t('Your name beside it')} hint={t('Everyone will see it. A first name or a pen name is fine.')} autoComplete="name" {...words('name')} />
            <Agree
              agreed={agreed}
              toggle={() => {
                setNote(null);
                setAgreed(!agreed);
              }}
            >
              {t('I’m 16 or older, and the museum may show this name beside the story, on its website and in its app. I can take it back.')}
            </Agree>
            <View>
              <Go label={step === 'sending' ? t('Sending…') : t('Send it to the museum')} onPress={() => send(() => missingOffer({ ...offer, card: card.id }, agreed), () => sendOffer(card))} />
              {note && (
                <Small accessibilityLiveRegion="polite" style={{ color: colors.amber }}>
                  {note}
                </Small>
              )}
            </View>
            <Small>{t(KEEPING)}</Small>
          </>
        ) : loading || (card && !ready) ? (
          <Small>{t('One moment…')}</Small>
        ) : (
          <>
            <Body>{state === 'open' ? t('This window is already open.') : t('This idea has no window. Some subjects are too grave to stand beside the news.')}</Body>
            <Choose />
          </>
        )}
      </View>
    </DimPage>
  );
}

/** A few ideas whose windows are dark. */
function Choose() {
  const nav = useNav();
  const { books, getDeck } = useLibrary();
  const { ready, windowFor } = useStories();
  const [offered, setOffered] = useState<Card[]>([]);
  const look = useCallback(async () => {
    const found = new Map<string, Card>();
    for (let tries = 0; tries < 16 && found.size < 4; tries++) {
      const book = pick(books);
      if (found.has(book.id)) continue;
      const dark = (await getDeck(book.id).catch(() => [])).filter((card) => windowFor(card).state === 'dark');
      if (dark.length) found.set(book.id, pick(dark));
    }
    return [...found.values()];
  }, [books, getDeck, windowFor]);
  useEffect(() => {
    let current = true;
    if (ready) look().then((cards) => current && setOffered(cards));
    return () => {
      current = false;
    };
  }, [ready, look]);
  return (
    <View>
      <Small style={{ marginBottom: 8 }}>{t('Choose one of these, or go to any idea whose window is dark and look out of it.')}</Small>
      {offered.map((card) => (
        <Pressable key={card.id} accessibilityRole="button" onPress={() => nav.setParams({ id: card.id } as never)} style={styles.offered}>
          <Text style={styles.headline}>{card.headline}</Text>
          <Small>
            {card.author}, {card.book}
          </Small>
        </Pressable>
      ))}
      <Go label={t('Show me others')} onPress={() => look().then(setOffered)} />
    </View>
  );
}

const styles = sheet(() => ({
  input: { minHeight: 50, padding: 12, fontFamily: fonts.text, fontSize: 16.5, lineHeight: 25, color: colors.ivory, borderWidth: 1, borderColor: colors.line, backgroundColor: 'rgba(8,5,4,0.45)', textAlignVertical: 'top' },
  pair: { flexDirection: 'row', gap: 12 },
  part: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 12, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 20 },
  number: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: colors.amber, textAlign: 'center', fontFamily: fonts.display, fontSize: 21, lineHeight: 32, color: colors.amber },
  sub: { fontSize: 29, lineHeight: 33, flex: 1 },
  rooms: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  room: { minHeight: 44, paddingHorizontal: 16, justifyContent: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: 22, backgroundColor: 'rgba(8,5,4,0.45)' },
  chosen: { backgroundColor: colors.amber, borderColor: colors.amber },
  roomText: { fontFamily: fonts.text, fontSize: 16, color: colors.ivory },
  agree: { flexDirection: 'row', gap: 14, alignItems: 'flex-start', minHeight: 44 },
  box: { width: 26, height: 26, marginTop: 2, borderWidth: 1.5, borderColor: colors.amber, alignItems: 'center', justifyContent: 'center' },
  check: { fontSize: 17, lineHeight: 21, color: colors.ink },
  about: { borderLeftWidth: 2, borderLeftColor: colors.amber, paddingLeft: 16, gap: 2 },
  headline: { fontFamily: fonts.display, fontSize: 25, lineHeight: 28, color: colors.ivory },
  offered: { borderTopWidth: 1, borderTopColor: colors.line, paddingVertical: 14, gap: 3 },
}));
