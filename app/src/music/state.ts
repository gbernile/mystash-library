import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

const KEY = 'mystash.music.v1';

/**
 * Whether the visitor wants music (on until they switch it off, and remembered),
 * and what else is making sound right now: the audio guide or a talk. Music steps aside for those.
 */
let on = true;
const busy = new Set<string>();
let state = { on, busy: false };
const listeners = new Set<() => void>();
const show = () => {
  state = { on, busy: busy.size > 0 };
  listeners.forEach((tell) => tell());
};
const listen = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};

AsyncStorage.getItem(KEY)
  .then((saved) => {
    if (saved === null) return;
    on = saved !== 'off';
    show();
  })
  .catch(() => {});

export function setMusic(next: boolean) {
  on = next;
  AsyncStorage.setItem(KEY, next ? 'on' : 'off').catch(() => {});
  show();
}

/** Something else is speaking or playing, so the music fades out until it stops. */
export function setBusy(who: string, speaking: boolean) {
  if (speaking === busy.has(who)) return;
  if (speaking) busy.add(who);
  else busy.delete(who);
  show();
}

export const useMusic = () => useSyncExternalStore(listen, () => state, () => state);
