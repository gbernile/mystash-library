import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { useLibrary } from '../content/LibraryProvider';
import { ask, canConnect, forgetKey, readKey, saveKey } from './ask';
import { modelFor, PROVIDERS, type ProviderId, type Question } from './providers';

const CHOICE = 'mystash.guide.v1';

type Guide = {
  /** Whether the guide is part of the museum at all. */
  open: boolean;
  /** The connected AI service, if there is one. */
  connected: ProviderId | null;
  /** Tries a key with a short question, and keeps it only if it works. */
  connect: (id: ProviderId, key: string) => Promise<void>;
  disconnect: () => Promise<void>;
  answer: (question: Question) => Promise<string>;
};

const GuideContext = createContext<Guide | null>(null);

const HELLO: Question = { system: 'You are testing a connection.', turns: [{ role: 'user', text: 'Reply with the word: ready' }] };

/** The optional guide, who answers with the reader's own AI account. */
export function GuideProvider({ children }: { children: ReactNode }) {
  const { features, catalog } = useLibrary();
  const [connected, setConnected] = useState<ProviderId | null>(null);
  const { models } = catalog;

  useEffect(() => {
    (async () => {
      const id = (await AsyncStorage.getItem(CHOICE)) as ProviderId | null;
      if (id && id in PROVIDERS && (await readKey(id))) setConnected(id);
    })().catch(() => {});
  }, []);

  const connect = useCallback(
    async (id: ProviderId, pasted: string) => {
      const key = pasted.trim();
      await ask(id, key, modelFor(id, models), HELLO);
      await saveKey(id, key);
      await AsyncStorage.setItem(CHOICE, id);
      // Only one key is ever kept
      if (connected && connected !== id) await forgetKey(connected);
      setConnected(id);
    },
    [connected, models],
  );
  const disconnect = useCallback(async () => {
    if (connected) await forgetKey(connected);
    await AsyncStorage.removeItem(CHOICE);
    setConnected(null);
  }, [connected]);
  const answer = useCallback(
    async (question: Question) => {
      const id = connected ?? 'gemini';
      const key = connected ? await readKey(connected) : null;
      if (canConnect && !key) throw new Error('Your key is no longer on this phone. Connect the guide again at the front desk.');
      return ask(id, key ?? '', modelFor(id, models), question);
    },
    [connected, models],
  );

  const value = useMemo(() => ({ open: features.guide, connected, connect, disconnect, answer }), [features.guide, connected, connect, disconnect, answer]);
  return <GuideContext value={value}>{children}</GuideContext>;
}

export function useGuide() {
  const guide = use(GuideContext);
  if (!guide) throw new Error('useGuide needs a GuideProvider');
  return guide;
}
