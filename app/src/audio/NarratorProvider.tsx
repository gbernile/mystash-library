import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import type { Book, Card } from '../content/types';
import { language, localeOf, t } from '../i18n';
import { useProgress } from '../progress/ProgressProvider';
import { bestVoice, hasVoice, languagesOf, scriptFor, type Voice } from './script';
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
  /** Why it couldn't, in words for the visitor. `again` is whether there is a play button beside them. */
  whySilent: (card: Card, again: boolean) => string;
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
  /** What this device can speak with. Empty until it is known. */
  const voices = useRef<Voice[]>([]);
  /** The device has no voice for the language of the card that stayed silent. */
  const [voiceless, setVoiceless] = useState(false);
  const bell = useRef<AudioPlayer | null>(null);
  /** Each reading gets a number, so late news from an earlier one is ignored. */
  const reading = useRef(0);
  const place = useRef<{ id: string; at: number } | null>(null);
  const current = useRef<{ card: Card; book: Book; deeper: boolean; then?: () => void } | null>(null);
  const waiting = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    Speech.getAvailableVoicesAsync()
      .then((found) => (voices.current = found))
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
      const spoken = card.language ?? 'en';
      setVoiceless(false);
      // Without a voice for it, a device reads any language with the voice it has. Nobody should have to hear that.
      if (language() !== 'en') {
        if (!voices.current.length) voices.current = await Promise.race([Speech.getAvailableVoicesAsync().catch(() => []), new Promise<Voice[]>((done) => setTimeout(done, 1000, []))]);
        if (!mine()) return;
        if (voices.current.length && !hasVoice(voices.current, spoken)) {
          setVoiceless(true);
          clearTimeout(waiting.current);
          return giveUp();
        }
      }
      const languageAt = languagesOf(card);
      // Handed over all at once, so there is no gap between sentences
      script.slice(from).forEach((text, i, rest) => {
        const tongue = languageAt(from + i);
        const voice = bestVoice(voices.current, tongue);
        Speech.speak(text, {
          language: voice && tongue !== 'en' ? voice.language.replace('_', '-') : localeOf(tongue),
          voice: voice?.identifier,
          rate: rateFor(speed, chromeOnWindows && voice?.localService !== false),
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
        });
      });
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

  const whySilent = useCallback(
    (card: Card, again: boolean) => {
      if (voiceless) return card.language ? t('This device has no voice for your language. You can add one in its settings.') : t('This idea is in English, and this device has no English voice.');
      if (card.language) return again ? t('The voice didn’t start. Tap play to try again, or check that your device has a voice for your language.') : t('The voice didn’t start. Check that your device has a voice for your language.');
      return again ? t('The voice didn’t start. Tap play to try again, or check that your device has an English voice.') : t('The voice didn’t start. Check that your device has an English voice.');
    },
    [voiceless],
  );

  const value = useMemo(() => ({ speaking, line, silent, whySilent, play, pause, changeSpeed, goDeeper, chime }), [speaking, line, silent, whySilent, play, pause, changeSpeed, goDeeper, chime]);
  return <NarratorContext value={value}>{children}</NarratorContext>;
}

export function useNarrator() {
  const narrator = use(NarratorContext);
  if (!narrator) throw new Error('useNarrator needs a NarratorProvider');
  return narrator;
}
