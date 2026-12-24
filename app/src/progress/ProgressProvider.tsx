import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { bookIdOf } from '../content/library';
import { language } from '../i18n';
import { streakFrom, today } from './days';
import { onOtherTab } from './otherTabs';
import { EMPTY, join, parseSaved, type Saved } from './saved';

type Switch = 'window' | 'special' | 'largeText' | 'plugin' | 'deeper';

const KEY = 'mystash.progress.v1';
/** Where a damaged record goes, so that it can still be rescued by hand. */
const DAMAGED = 'mystash.progress.damaged';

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
  setGreeted: () => void;
  toggleSetting: (name: Switch) => void;
  setReminder: (hour: number | null) => void;
  setSpeed: (speed: number) => void;
  setLanguage: (language: string) => void;
};

const ProgressContext = createContext<Progress | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState(EMPTY);
  const [ready, setReady] = useState(false);

  /** False when the record couldn't even be looked at. Then this visit isn't saved, so that nothing is lost. */
  const [safe, setSafe] = useState(true);

  useEffect(() => {
    (async () => {
      const text = await AsyncStorage.getItem(KEY).catch(() => AsyncStorage.getItem(KEY));
      if (!text) return;
      const found = parseSaved(text);
      if (!found?.whole) await AsyncStorage.setItem(DAMAGED, text);
      if (found) setSaved(found.saved);
    })()
      .catch(() => setSafe(false))
      .finally(() => setReady(true));
    return onOtherTab(KEY, (text) => {
      const theirs = parseSaved(text);
      if (theirs?.whole) setSaved((mine) => join(mine, theirs.saved));
    });
  }, []);

  useEffect(() => {
    if (ready && safe) AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(() => {});
  }, [ready, safe, saved]);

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
      kept: s.kept.some((k) => k.id === id) ? s.kept.filter((k) => k.id !== id) : [...s.kept, { id, headline, ...(language() === 'en' ? {} : { language: language() }) }],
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
  const setGreeted = useCallback(() => {
    setSaved((s) => ({ ...s, greeted: today() }));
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

  const setLanguage = useCallback((next: string) => {
    setSaved((s) => ({ ...s, settings: { ...s.settings, language: next } }));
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
      setGreeted,
      toggleSetting,
      setReminder,
      setSpeed,
      setLanguage,
    };
  }, [saved, ready, markRead, toggleKept, answerQuiz, setBookmark, setTour, setGreeted, toggleSetting, setReminder, setSpeed, setLanguage]);

  return <ProgressContext value={value}>{children}</ProgressContext>;
}

export function useProgress() {
  const progress = use(ProgressContext);
  if (!progress) throw new Error('useProgress needs a ProgressProvider');
  return progress;
}

export const useReadingSize = () => (useProgress().settings.largeText ? 19 : 16.5);
