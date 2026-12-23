import { useCallback, useEffect, useRef, useState } from 'react';

import { language, localeOf, phrase, t } from '../i18n';
import type { Dictation } from './dictation';
import { withSpeech } from './outbox';

/** The browser's speech recognition. TypeScript doesn't know it, as it was never made a standard. */
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  abort: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type Maker = new () => Recognition;

const browser = globalThis as { SpeechRecognition?: Maker; webkitSpeechRecognition?: Maker };
const Recognizer = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;

/** Firefox has none. */
export const canDictate = !!Recognizer;

const PROBLEMS: Record<string, string> = {
  'not-allowed': phrase('The microphone is blocked for this page. Allow it in your browser, or type your note.'),
  'service-not-allowed': phrase('This browser doesn’t allow dictation here. Please type your note.'),
  'audio-capture': phrase('No microphone was found. Please type your note.'),
  'no-speech': phrase('Nothing was heard. Tap to try again.'),
};

/** Writes what the tester says after what is already in the box. The sound itself is never kept. */
export function useDictation(onText: (text: string) => void): Dictation {
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const current = useRef<Recognition | null>(null);

  const stop = useCallback(() => {
    const recognition = current.current;
    current.current = null; // Words still on their way no longer count
    recognition?.abort();
    setListening(false);
  }, []);
  useEffect(() => stop, [stop]);

  const start = (before: string) => {
    if (!Recognizer) return;
    stop();
    setProblem(null);
    const recognition = new Recognizer();
    const isCurrent = () => current.current === recognition;
    recognition.lang = language() === 'en' ? navigator.language : localeOf(language());
    // Chrome on Android repeats earlier words when it listens on and on
    recognition.continuous = !/Android/.test(navigator.userAgent);
    recognition.interimResults = true;
    recognition.onresult = ({ results }) => {
      if (isCurrent()) onText(withSpeech(before, Array.from(results, (result) => result[0]?.transcript ?? '')));
    };
    recognition.onerror = ({ error }) => {
      if (isCurrent()) setProblem(t(PROBLEMS[error] ?? phrase('Dictation stopped working. Please type your note.')));
    };
    recognition.onend = () => {
      if (isCurrent()) stop();
    };
    current.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      stop();
      setProblem(t('Dictation didn’t start. Please type your note.'));
    }
  };

  return { listening, problem, start, stop };
}
