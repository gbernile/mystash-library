import { useCallback, useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { hashFor, placeFor } from './hash';
import { navigationRef } from './routes';
import { walkState, withWalk } from './walkState';

const onWeb = Platform.OS === 'web';

/** Keeps the browser's address and back button in step with the app. Does nothing on a phone. */
export function useBrowserHistory(rooms: string[]) {
  const last = useRef<{ key: string; depth: number } | null>(null);

  /** The app itself went back, and the browser is following. */
  const goingBack = useRef(false);

  const onStateChange = useCallback(() => {
    if (!onWeb || !navigationRef.isReady()) return;
    const state = navigationRef.getRootState();
    const route = state?.routes[state.index];
    if (!state || !route) return;
    const hash = hashFor(route);
    const before = last.current;
    last.current = { key: route.key, depth: state.index };
    if (window.location.hash.slice(1) === hash) return;
    if (!before || before.key === route.key) window.history.replaceState(walkState(route), '', `#${hash}`);
    else if (state.index < before.depth) {
      goingBack.current = true;
      window.history.go(state.index - before.depth);
    }
    else window.history.pushState(walkState(route), '', `#${hash}`);
  }, []);

  useEffect(() => {
    if (!onWeb) return;
    const onHash = () => {
      if (!navigationRef.isReady()) return;
      const state = navigationRef.getRootState();
      if (!state) return;
      const here = state.routes[state.index];
      if (goingBack.current && here) {
        // The screen returned to may show something else by now, such as another chapter
        goingBack.current = false;
        window.history.replaceState(walkState(here), '', `#${hashFor(here)}`);
        return;
      }
      const hash = window.location.hash.slice(1);
      const at = state.routes.map((r) => hashFor(r)).lastIndexOf(hash, state.index);
      if (at === state.index) return;
      if (at >= 0) navigationRef.dispatch({ type: 'POP', payload: { count: state.index - at } });
      else {
        const { name, params } = withWalk(placeFor(hash, rooms), window.history.state);
        navigationRef.dispatch({ type: 'PUSH', payload: { name, params } });
      }
    };
    window.addEventListener('popstate', onHash);
    return () => window.removeEventListener('popstate', onHash);
  }, [rooms]);

  return onStateChange;
}

/** Opens on the place named in the address, with the reception behind it. */
export function initialState(rooms: string[]) {
  if (!onWeb) return undefined;
  const place = withWalk(placeFor(window.location.hash, rooms), window.history.state);
  if (place.name === 'Entrance') return undefined;
  if (place.name === 'Reception') return { index: 0, routes: [place] };
  return { index: 1, routes: [{ name: 'Reception' }, place] };
}
