import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { bookIdOf } from '../content/library';
import { streakFrom, today } from './days';

/** Everything is keyed by card ID, so new or longer decks never reset anyone's progress. */
export type Saved = {
  read: string[];
  kept: { id: string; headline: string }[];
  days: string[];
  quizzes: Record<string, boolean>;
  /** The line you reached in each whole book. */
  bookmarks: Record<string, number>;
  /** Today's three works, fixed once chosen. */
  tour: { day: string; ids: string[] } | null;
  /** `reminder` is the hour of the daily notification, or null for none. `speed` and `deeper` are the audio guide's: how fast it reads, and whether it reads "Go deeper" too. `plugin` is whether the reader says their AI has the museum plugin. */
  settings: { window: boolean; largeText: boolean; plugin: boolean; reminder: number | null; speed: number; deeper: boolean };
};

type Switch = 'window' | 'largeText' | 'plugin' | 'deeper';

const EMPTY: Saved = {
  read: [],
  kept: [],
  days: [],
  quizzes: {},
  bookmarks: {},
  tour: null,
  settings: { window: true, largeText: false, plugin: false, reminder: null, speed: 1, deeper: false },
};
const KEY = 'mystash.progress.v1';

type Progress = Saved & {
  ready: boolean;
  streak: number;
  readIds: Set<string>;
  readPerBook: Map<string, number>;
  markRead: (id: string) => void;
  toggleKept: (id: string, headline: string) => void;
  answerQuiz: (id: string, correct: boolean) => void;
  setBookmark: (bookId: string, line: number) => void;
  setTour: (ids: string[]) => void;
  toggleSetting: (name: Switch) => void;
  setReminder: (hour: number | null) => void;
  setSpeed: (speed: number) => void;
};

const ProgressContext = createContext<Progress | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState(EMPTY);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((text) => {
        if (!text) return;
        const stored = JSON.parse(text) as Partial<Saved>;
        setSaved({ ...EMPTY, ...stored, settings: { ...EMPTY.settings, ...stored.settings } });
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(() => {});
  }, [ready, saved]);

  const markRead = useCallback((id: string) => {
    setSaved((s) => {
      const day = today();
      const read = s.read.includes(id) ? s.read : [...s.read, id];
      const days = s.days.includes(day) ? s.days : [...s.days, day];
      return read === s.read && days === s.days ? s : { ...s, read, days };
    });
  }, []);
  const toggleKept = useCallback((id: string, headline: string) => {
    setSaved((s) => ({
      ...s,
      kept: s.kept.some((k) => k.id === id) ? s.kept.filter((k) => k.id !== id) : [...s.kept, { id, headline }],
    }));
  }, []);
  const answerQuiz = useCallback((id: string, correct: boolean) => {
    setSaved((s) => (id in s.quizzes ? s : { ...s, quizzes: { ...s.quizzes, [id]: correct } }));
  }, []);
  const setBookmark = useCallback((bookId: string, line: number) => {
    setSaved((s) => (s.bookmarks[bookId] === line ? s : { ...s, bookmarks: { ...s.bookmarks, [bookId]: line } }));
  }, []);
  const setTour = useCallback((ids: string[]) => {
    setSaved((s) => ({ ...s, tour: { day: today(), ids } }));
  }, []);
  const toggleSetting = useCallback((name: Switch) => {
    setSaved((s) => ({ ...s, settings: { ...s.settings, [name]: !s.settings[name] } }));
  }, []);

  const setReminder = useCallback((reminder: number | null) => {
    setSaved((s) => ({ ...s, settings: { ...s.settings, reminder } }));
  }, []);

  const setSpeed = useCallback((speed: number) => {
    setSaved((s) => ({ ...s, settings: { ...s.settings, speed } }));
  }, []);

  const value = useMemo(() => {
    const readPerBook = new Map<string, number>();
    for (const id of saved.read) readPerBook.set(bookIdOf(id), (readPerBook.get(bookIdOf(id)) ?? 0) + 1);
    return {
      ...saved,
      ready,
      streak: streakFrom(saved.days),
      readIds: new Set(saved.read),
      readPerBook,
      markRead,
      toggleKept,
      answerQuiz,
      setBookmark,
      setTour,
      toggleSetting,
      setReminder,
      setSpeed,
    };
  }, [saved, ready, markRead, toggleKept, answerQuiz, setBookmark, setTour, toggleSetting, setReminder, setSpeed]);

  return <ProgressContext value={value}>{children}</ProgressContext>;
}

export function useProgress() {
  const progress = use(ProgressContext);
  if (!progress) throw new Error('useProgress needs a ProgressProvider');
  return progress;
}

export const useReadingSize = () => (useProgress().settings.largeText ? 19 : 16.5);
