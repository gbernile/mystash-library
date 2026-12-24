import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { t } from '../i18n';
import { today } from '../progress/days';
import { BLANK, newCodes, NO_OFFER, sendIdea, sendOffer, takeBack, type Classic, type Offer, type Sent } from './draft';

const KEY = 'mystash.contributions.v1';
/** Phones follow once the app itself is built; its requests come from no web page, and the letter box takes only those. */
const LETTER_BOX = Platform.OS === 'web' ? '/contribute' : undefined;
export const canContribute = !!LETTER_BOX;

type Codes = { ref: string; key: string };
type Saved = { idea: Classic; offer: Offer; codes: { idea: Codes; offer: Codes }; sent: Sent[] };

// One copy for all screens: the ones underneath must see what was just sent, and never write an older list over it.
// The codes belong to the draft, so one sent twice after a lost answer arrives once.
let now: Saved = { idea: BLANK, offer: NO_OFFER, codes: { idea: newCodes(), offer: newCodes() }, sent: [] };
let loaded = false;
let loading: Promise<void> | undefined;
let state = { ...now, loaded };
const listeners = new Set<() => void>();
const show = () => {
  state = { ...now, loaded };
  listeners.forEach((tell) => tell());
};
const listen = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};

const load = () =>
  (loading ??= AsyncStorage.getItem(KEY)
    .then((text) => {
      const saved = JSON.parse(text ?? '{}') as Partial<Saved>;
      const typed = now;
      now = {
        // Words typed in the meantime win
        idea: typed.idea === BLANK ? { ...BLANK, ...saved.idea } : typed.idea,
        offer: typed.offer === NO_OFFER ? { ...NO_OFFER, ...saved.offer } : typed.offer,
        codes: saved.codes?.idea && saved.codes.offer ? saved.codes : typed.codes,
        sent: saved.sent ?? [],
      };
    })
    .catch(() => {})
    .then(() => {
      loaded = true;
      show();
    }));

function keep(next: Partial<Saved>) {
  now = { ...now, ...next };
  show();
  // Before the saved list is read, writing would lose it
  load().then(() => AsyncStorage.setItem(KEY, JSON.stringify(now)).catch(() => {}));
}

const remember = (item: Omit<Sent, 'day'>) => [{ ...item, day: today() }, ...now.sent];

const actions = {
  write: (change: Partial<Classic>) => keep({ idea: { ...now.idea, ...change } }),
  writeOffer: (change: Partial<Offer>) => keep({ offer: { ...now.offer, ...change } }),
  // The name stays for the next one
  send: async () => {
    const { idea, codes } = now;
    const answer = await sendIdea(LETTER_BOX!, idea, codes.idea);
    if (answer === 'arrived') keep({ idea: { ...BLANK, name: idea.name }, codes: { ...now.codes, idea: newCodes() }, sent: remember({ ...codes.idea, headline: idea.headline.trim(), idea }) });
    return answer;
  },
  sendOffer: async (card: { id: string; headline: string }) => {
    const { codes } = now;
    const offer = { ...now.offer, card: card.id };
    const answer = await sendOffer(LETTER_BOX!, offer, codes.offer);
    if (answer === 'arrived') keep({ offer: { ...NO_OFFER, name: offer.name }, codes: { ...now.codes, offer: newCodes() }, sent: remember({ ...codes.offer, headline: t('A story for “{idea}”', { idea: card.headline }), offer }) });
    return answer;
  },
  /** The museum lets go of it; the visitor's own copy stays. */
  withdraw: async (gone: Sent) => {
    const answer = await takeBack(LETTER_BOX!, gone);
    if (answer === 'arrived') keep({ sent: now.sent.map((item) => (item.ref === gone.ref ? { ...item, back: true } : item)) });
    return answer;
  },
  /** Takes the visitor's own copy down too. */
  forget: ({ ref }: Sent) => keep({ sent: now.sent.filter((item) => item.ref !== ref) }),
};

/** What is being written for the museum and what was already sent, kept on this device. */
export function useContributions() {
  const shown = useSyncExternalStore(listen, () => state, () => state);
  useEffect(() => {
    load();
  }, []);
  return { ...shown, ...actions };
}
