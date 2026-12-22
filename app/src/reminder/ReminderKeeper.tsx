import { useEffect, useMemo, useState } from 'react';

import { useLibrary } from '../content/LibraryProvider';
import { useNav } from '../navigation/routes';
import { useProgress } from '../progress/ProgressProvider';
import { useOpenTour } from '../today/useOpenTour';
import { setReminders, useReminderTap, useReturn } from './device';
import { planReminders } from './plan';

/** Keeps the phone's waiting reminders right, and opens today's works when one is tapped. */
export function ReminderKeeper() {
  const nav = useNav();
  const { books } = useLibrary();
  const { readPerBook, days, settings } = useProgress();
  const tour = useOpenTour();
  const [visit, setVisit] = useState(0);
  useReturn(() => setVisit((n) => n + 1));

  const hour = settings.reminder;
  // As text, so that reading an idea only touches the phone's list when the list really changes
  const plan = useMemo(
    () => JSON.stringify(planReminders({ books, readPerBook, days, hour })),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `visit` moves the plan on to a new day
    [books, readPerBook, days, hour, visit],
  );
  useEffect(() => {
    setReminders((JSON.parse(plan) as { at: string; title: string; body: string }[]).map((r) => ({ ...r, at: new Date(r.at) })));
  }, [plan]);

  useReminderTap(async () => {
    // The reception goes underneath, so that Back leads somewhere useful
    nav.navigate('Reception', undefined, { pop: true });
    const id = await tour.find().catch(() => undefined);
    if (id) tour.open(id);
  });
  return null;
}
