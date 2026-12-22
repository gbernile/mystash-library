import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { today } from '../progress/days';
import { BLANK, newCodes, sendIdea, takeBack, type Draft, type Sent } from './draft';

const KEY = 'mystash.contributions.v1';
/** Phones follow once the app itself is built; its requests come from no web page, and the letter box takes only those. */
const LETTER_BOX = Platform.OS === 'web' ? '/contribute' : undefined;
export const canContribute = !!LETTER_BOX;

type Saved = { draft: Draft; codes: { ref: string; key: string }; sent: Sent[] };

/** The idea being written and those already sent, kept on this device. */
export function useContributions() {
  const [draft, setDraft] = useState(BLANK);
  const [sent, setSent] = useState<Sent[]>([]);
  // The codes belong to the draft, so an idea sent twice after a lost answer arrives once
  const now = useRef<Saved | null>(null);
  const keep = (next: Partial<Saved>) => {
    const all = { ...(now.current ?? { draft: BLANK, codes: newCodes(), sent: [] }), ...next };
    now.current = all;
    setDraft(all.draft);
    setSent(all.sent);
    AsyncStorage.setItem(KEY, JSON.stringify(all)).catch(() => {});
  };

  useEffect(() => {
    let current = true;
    AsyncStorage.getItem(KEY)
      .then((saved) => {
        // Words typed in the meantime win
        if (!current || !saved || now.current) return;
        const { draft: words, codes, sent: before } = JSON.parse(saved) as Saved;
        now.current = { draft: { ...BLANK, ...words }, codes: codes ?? newCodes(), sent: before ?? [] };
        setDraft(now.current.draft);
        setSent(now.current.sent);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, []);

  return {
    draft,
    sent,
    write: (change: Partial<Draft>) => keep({ draft: { ...draft, ...change } }),
    send: async () => {
      const { codes, sent: before } = now.current!;
      const answer = await sendIdea(LETTER_BOX!, draft, codes);
      // The name stays for the next idea
      if (answer === 'arrived') keep({ draft: { ...BLANK, name: draft.name }, codes: newCodes(), sent: [{ ...codes, headline: draft.headline.trim(), day: today() }, ...before] });
      return answer;
    },
    withdraw: async (idea: Sent) => {
      const answer = await takeBack(LETTER_BOX!, idea);
      if (answer === 'arrived') keep({ sent: now.current!.sent.filter(({ ref }) => ref !== idea.ref) });
      return answer;
    },
  };
}
