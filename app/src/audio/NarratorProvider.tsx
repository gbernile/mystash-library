import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import type { Book, Card } from '../content/types';
import { useProgress } from '../progress/ProgressProvider';
import { bestVoice, scriptFor, type Voice } from './script';
import { nextSpeed, rateFor } from './speed';

/** If the device hasn't said a word by now, it has no voice to say it with. */
const PATIENCE = 8000;
const chromeOnWindows = Platform.OS === 'web' && /Windows.*Chrome\//.test(navigator.userAgent);

type Narrator = {
  /** The card being read aloud right now. */
  speaking: string | null;
  /** The line of the script being read, or where it was paused. */
  line: { id: string; at: number } | null;
  /** The card whose reading couldn't start. */
  silent: string | null;
  /** Reads a card, from where it was paused if it was, or goes on with the deeper part if only the short card was read. `then` runs only when it is read to the end. */
  play: (card: Card, book: Book, deeper: boolean, then?: () => void) => void;
  pause: () => void;
  changeSpeed: () => void;
  /** Adds or leaves out the deeper part of the card being read. */
  goDeeper: (deeper: boolean) => void;
  chime: () => void;
};

const NarratorContext = createContext<Narrator | null>(null);

/** The museum's audio guide: one voice, so starting a card always stops the one before. */
export function NarratorProvider({ children }: { children: ReactNode }) {
  const { settings, setSpeed } = useProgress();
  const [speaking, setSpeaking] = useState<string | null>(null);
  const [silent, setSilent] = useState<string | null>(null);
  const [line, setLine] = useState<Narrator['line']>(null);
  const voice = useRef<Voice | undefined>(undefined);
  const bell = useRef<AudioPlayer | null>(null);
  /** Each reading gets a number, so late news from an earlier one is ignored. */
  const reading = useRef(0);
  const place = useRef<{ id: string; at: number } | null>(null);
  const current = useRef<{ card: Card; book: Book; deeper: boolean; then?: () => void } | null>(null);
  const waiting = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    Speech.getAvailableVoicesAsync()
      .then((voices) => (voice.current = bestVoice(voices)))
      .catch(() => {});
    // People listening on purpose want to hear it, also with the phone on silent
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
    return () => {
      Speech.stop().catch(() => {});
      bell.current?.remove();
    };
  }, []);

  const hush = useCallback(() => {
    reading.current++;
    clearTimeout(waiting.current);
    return Speech.stop().catch(() => {});
  }, []);

  const start = useCallback(
    async (card: Card, book: Book, deeper: boolean, speed: number, then?: () => void) => {
      const stopped = hush();
      const me = reading.current;
      const mine = () => reading.current === me;
      const script = scriptFor(card, book, deeper);
      const from = place.current?.id === card.id ? place.current.at : 0;
      place.current = { id: card.id, at: from };
      current.current = { card, book, deeper, then };
      setSpeaking(card.id);
      setSilent(null);
      const finish = () => {
        place.current = deeper ? null : { id: card.id, at: script.length };
        setLine(null);
        setSpeaking(null);
        then?.();
      };
      // The deeper part was switched off while it was being read
      if (from >= script.length) return finish();
      const giveUp = () => {
        if (!mine()) return;
        hush();
        setSpeaking(null);
        setSilent(card.id);
      };
      waiting.current = setTimeout(giveUp, PATIENCE);
      await stopped;
      if (!mine()) return;
      const rate = rateFor(speed, chromeOnWindows && voice.current?.localService !== false);
      // Handed over all at once, so there is no gap between sentences
      script.slice(from).forEach((text, i, rest) =>
        Speech.speak(text, {
          language: 'en-US',
          voice: voice.current?.identifier,
          rate,
          onStart: () => {
            if (!mine()) return;
            clearTimeout(waiting.current);
            place.current = { id: card.id, at: from + i };
            setLine(place.current);
          },
          onDone: () => {
            if (mine() && i === rest.length - 1) finish();
          },
          onError: giveUp,
        }),
      );
    },
    [hush],
  );

  const play = useCallback(
    (card: Card, book: Book, deeper: boolean, then?: () => void) => {
      // Nothing left to read means it is asked for again
      if (place.current?.id === card.id && place.current.at >= scriptFor(card, book, deeper).length) place.current = null;
      void start(card, book, deeper, settings.speed, then);
    },
    [start, settings.speed],
  );
  const pause = useCallback(() => {
    hush();
    setSpeaking(null);
  }, [hush]);
  const changeSpeed = useCallback(() => {
    const speed = nextSpeed(settings.speed);
    setSpeed(speed);
    const now = current.current;
    if (speaking && now) start(now.card, now.book, now.deeper, speed, now.then);
  }, [settings.speed, setSpeed, speaking, start]);
  const goDeeper = useCallback(
    (deeper: boolean) => {
      const now = current.current;
      if (speaking && now) start(now.card, now.book, deeper, settings.speed, now.then);
    },
    [settings.speed, speaking, start],
  );
  const chime = useCallback(() => {
    try {
      bell.current ??= createAudioPlayer(require('../../assets/chime.wav'));
      bell.current.seekTo(0).catch(() => {});
      bell.current.play();
    } catch {
      // The pause between two ideas is enough on its own
    }
  }, []);

  const value = useMemo(() => ({ speaking, line, silent, play, pause, changeSpeed, goDeeper, chime }), [speaking, line, silent, play, pause, changeSpeed, goDeeper, chime]);
  return <NarratorContext value={value}>{children}</NarratorContext>;
}

export function useNarrator() {
  const narrator = use(NarratorContext);
  if (!narrator) throw new Error('useNarrator needs a NarratorProvider');
  return narrator;
}
