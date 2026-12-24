import { useEffect, useMemo, useState } from 'react';

import { language } from '../i18n';
import { useProgress } from '../progress/ProgressProvider';
import { bookIdOf } from './library';
import { useLibrary } from './LibraryProvider';

/** The kept ideas. Their headlines were saved in the language of that day, so the ones from another day are looked up again. */
export function useKept() {
  const { kept } = useProgress();
  const { getDeck } = useLibrary();
  const [found, setFound] = useState(new Map<string, string>());
  const foreign = useMemo(() => kept.filter((k) => (k.language ?? 'en') !== language()).map((k) => k.id), [kept]);
  useEffect(() => {
    if (!foreign.length) return;
    let current = true;
    const books = [...new Set(foreign.map(bookIdOf))];
    Promise.all(books.map((id) => getDeck(id).catch(() => []))).then((decks) => {
      if (current) setFound(new Map(decks.flat().map((card) => [card.id, card.headline])));
    });
    return () => {
      current = false;
    };
  }, [foreign, getDeck]);
  return kept.map((k) => ({ ...k, headline: found.get(k.id) ?? k.headline }));
}
