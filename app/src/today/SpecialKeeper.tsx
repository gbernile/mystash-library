import { useEffect, useEffectEvent } from 'react';
import { AppState } from 'react-native';

import { navigationRef, useNav } from '../navigation/routes';
import { today } from '../progress/days';
import { useProgress } from '../progress/ProgressProvider';
import { useOpenTour } from './useOpenTour';

/** Only a visitor who has just come in is taken along, never one who followed a link or is reading. */
const atTheDoor = () => ['Entrance', 'Reception'].includes(navigationRef.getCurrentRoute()?.name ?? '');

/** When the visitor wants it so, the first visit of each day starts with Today's Special. */
export function SpecialKeeper() {
  const nav = useNav();
  const { settings, greeted, setGreeted } = useProgress();
  const tour = useOpenTour();

  const welcome = useEffectEvent(async () => {
    if (!settings.special || greeted === today() || tour.seen || !atTheDoor()) return;
    const id = await tour.find().catch(() => undefined);
    // By now they may have gone somewhere themselves
    if (!id || !atTheDoor()) return;
    setGreeted();
    // The reception goes underneath, so that Back leads somewhere useful
    nav.navigate('Reception');
    tour.open(id);
  });

  useEffect(() => {
    welcome();
    // An app that stayed open overnight starts the new day here
    const back = AppState.addEventListener('change', (state) => {
      if (state === 'active') welcome();
    });
    return () => back.remove();
  }, []);
  return null;
}
