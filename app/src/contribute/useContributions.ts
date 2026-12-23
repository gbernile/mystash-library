import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { today } from '../progress/days';
import { BLANK, newCodes, NO_OFFER, sendIdea, sendOffer, takeBack, type Classic, type Offer, type Sent } from './draft';

const KEY = 'mystash.contributions.v1';
/** Phones follow once the app itself is built; its requests come from no web page, and the letter box takes only those. */
const LETTER_BOX = Platform.OS === 'web' ? '/contribute' : undefined;
export const canContribute = !!LETTER_BOX;

type Codes = { ref: string; key: string };
type Saved = { idea: Classic; offer: Offer; codes: { idea: Codes; offer: Codes }; sent: Sent[] };
const nothing = (): Saved => ({ idea: BLANK, offer: NO_OFFER, codes: { idea: newCodes(), offer: newCodes() }, sent: [] });

/** What is being written for the museum and what was already sent, kept on this device. */
export function useContributions() {
  const [shown, setShown] = useState(nothing);
  // The codes belong to the draft, so one sent twice after a lost answer arrives once
  const now = useRef<Saved | null>(null);
  const keep = (next: Partial<Saved>) => {
    const all = { ...(now.current ?? shown), ...next };
    now.current = all;
    setShown(all);
    AsyncStorage.setItem(KEY, JSON.stringify(all)).catch(() => {});
  };

  useEffect(() => {
    let current = true;
    AsyncStorage.getItem(KEY)
      .then((text) => {
        // Words typed in the meantime win
        if (!current || !text || now.current) return;
        const saved = JSON.parse(text) as Partial<Saved>;
        const fresh = nothing();
        now.current = {
          idea: { ...BLANK, ...saved.idea },
          offer: { ...NO_OFFER, ...saved.offer },
          codes: saved.codes?.idea && saved.codes.offer ? saved.codes : fresh.codes,
          sent: saved.sent ?? [],
        };
        setShown(now.current);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, []);

  const { idea, offer, sent } = shown;
  const remember = (codes: Codes, headline: string) => [{ ...codes, headline, day: today() }, ...(now.current?.sent ?? sent)];
  return {
    idea,
    offer,
    sent,
    write: (change: Partial<Classic>) => keep({ idea: { ...(now.current ?? shown).idea, ...change } }),
    writeOffer: (change: Partial<Offer>) => keep({ offer: { ...(now.current ?? shown).offer, ...change } }),
    // The name stays for the next one
    send: async () => {
      const { codes } = now.current ?? shown;
      const answer = await sendIdea(LETTER_BOX!, idea, codes.idea);
      if (answer === 'arrived') keep({ idea: { ...BLANK, name: idea.name }, codes: { ...codes, idea: newCodes() }, sent: remember(codes.idea, idea.headline.trim()) });
      return answer;
    },
    sendOffer: async (card: { id: string; headline: string }) => {
      const { codes } = now.current ?? shown;
      const answer = await sendOffer(LETTER_BOX!, { ...offer, card: card.id }, codes.offer);
      if (answer === 'arrived') keep({ offer: { ...NO_OFFER, name: offer.name }, codes: { ...codes, offer: newCodes() }, sent: remember(codes.offer, `A story for “${card.headline}”`) });
      return answer;
    },
    withdraw: async (gone: Sent) => {
      const answer = await takeBack(LETTER_BOX!, gone);
      if (answer === 'arrived') keep({ sent: (now.current ?? shown).sent.filter(({ ref }) => ref !== gone.ref) });
      return answer;
    },
  };
}
