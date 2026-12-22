import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import type { Book, Card } from '../content/types';
import { canConnect } from '../guide/ask';
import { useGuide } from '../guide/GuideProvider';
import { aboutIdea, aboutStory, OPENERS } from '../guide/prompts';
import { PROVIDERS, type Question, type Turn } from '../guide/providers';
import { useNav } from '../navigation/routes';
import type { Story } from '../sources/types';
import { colors, fonts } from '../theme';
import { Body, Go, Small } from './ui';

/** Keeps one conversation with the guide, for as long as its screen is open. */
function useConversation() {
  const { answer } = useGuide();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [state, setState] = useState<{ busy: boolean; problem: string | null }>({ busy: false, problem: null });
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);
  const send = async (text: string, question: (turns: Turn[]) => Question) => {
    if (state.busy) return;
    const asked: Turn[] = [...turns, { role: 'user', text }];
    setTurns(asked);
    setState({ busy: true, problem: null });
    try {
      const reply = await answer(question(asked));
      if (!here.current) return;
      setTurns([...asked, { role: 'assistant', text: reply }]);
      setState({ busy: false, problem: null });
    } catch (error) {
      if (!here.current) return;
      setTurns(turns);
      setState({ busy: false, problem: (error as Error).message });
    }
  };
  return { turns, send, ...state };
}

function Answer({ text }: { text: string }) {
  return (
    <View style={styles.answer}>
      {text.split(/\n+/).map((line, i) => (
        <Body key={i} delta={-0.5}>
          {line}
        </Body>
      ))}
    </View>
  );
}

function Fine() {
  const { connected } = useGuide();
  return <Small>{connected ? `Written by AI (${PROVIDERS[connected].name}). It can be wrong.` : 'A sample. The real guide answers in the phone app.'}</Small>;
}

function NotYet() {
  const nav = useNav();
  return (
    <View style={styles.box}>
      <Small>A guide can answer your questions here, using your own AI account. It’s optional, and one of the services is free.</Small>
      <Go label="Meet the guide" onPress={() => nav.navigate('Guide')} />
    </View>
  );
}

/** Ask anything about one idea. */
export function AskAboutIdea({ card, book }: { card: Card; book: Book }) {
  const { connected } = useGuide();
  const { turns, send, busy, problem } = useConversation();
  const [draft, setDraft] = useState('');
  if (canConnect && !connected) return <NotYet />;
  const submit = (text: string) => {
    if (!text.trim() || busy) return;
    setDraft('');
    send(text.trim(), (all) => aboutIdea(card, book, all));
  };
  return (
    <View style={styles.box}>
      {turns.map((turn, i) =>
        turn.role === 'user' ? (
          <Body key={i} delta={-0.5} style={styles.asked}>
            {turn.text}
          </Body>
        ) : (
          <Answer key={i} text={turn.text} />
        ),
      )}
      {turns.length === 0 &&
        OPENERS.map((opener) => (
          <Pressable key={opener} accessibilityRole="button" onPress={() => submit(opener)} style={styles.opener}>
            <Body delta={-0.5} style={{ color: colors.amber }}>
              {opener}
            </Body>
          </Pressable>
        ))}
      {busy && <Small>The guide is thinking…</Small>}
      {problem && <Small>{problem}</Small>}
      <View style={styles.line}>
        <TextInput
          accessibilityLabel="Your question"
          placeholder={turns.length ? 'Ask something else' : 'Or ask your own question'}
          placeholderTextColor="#9A8D7D"
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={() => submit(draft)}
          submitBehavior="blurAndSubmit"
          returnKeyType="send"
          maxLength={500}
          style={styles.input}
        />
        <Go label="Ask" onPress={() => submit(draft)} style={!draft.trim() && { color: '#9A8D7D' }} />
      </View>
      {turns.length > 0 && <Fine />}
    </View>
  );
}

/** What the idea shows about one news story. */
export function AskAboutStory({ card, book, story }: { card: Card; book: Book; story: Story }) {
  const { connected } = useGuide();
  const { turns, send, busy, problem } = useConversation();
  if (canConnect && !connected) return <NotYet />;
  const answer = turns.find((t) => t.role === 'assistant');
  return (
    <View style={styles.box}>
      {answer ? (
        <>
          <Answer text={answer.text} />
          <Fine />
        </>
      ) : busy ? (
        <Small>The guide is thinking…</Small>
      ) : (
        <Go label="Ask the guide how they connect" onPress={() => send(story.title, () => aboutStory(card, book, story))} />
      )}
      {problem && <Small>{problem}</Small>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 10 },
  asked: { fontFamily: fonts.italic, color: colors.amber, marginTop: 6 },
  answer: { gap: 10 },
  opener: { minHeight: 44, justifyContent: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 16, borderBottomWidth: 1, borderBottomColor: colors.line },
  input: { flex: 1, minHeight: 48, fontFamily: fonts.text, fontSize: 16.5, color: colors.ivory },
});
