import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { useNarrator } from '../audio/NarratorProvider';
import { bookIdOf } from '../content/library';
import { useLibrary } from '../content/LibraryProvider';
import { navigationRef } from '../navigation/routes';
import { setBusy, useMusic } from './state';
import { musicFor, type Track } from './tracks';

/** The files are already quiet. In a room it plays as they are, and lower still beside the words of an idea. */
const IN_ROOM = 1;
const BESIDE_WORDS = 0.6;
const FADE_IN = 2500;
const FADE_OUT = 900;
/** Where the reader sits with the words, the music steps further back. */
const READING = new Set(['Idea', 'Listen', 'Read', 'Window', 'Talk', 'Debate']);
/** Before "Come in" the museum is silent, and browsers allow no sound before a tap anyway. */
const OUTSIDE = new Set(['Entrance', 'Closing']);
/** Safari on iPhones and iPads won't let a page set the volume, so the music stops and starts there instead of fading. */
const fixedVolume = Platform.OS === 'web' && /iP(hone|ad|od)|Macintosh.*Mobile/.test(navigator.userAgent);

type Here = { track: Track | null; level: number };

function useHere(): Here {
  const { byId, debates } = useLibrary();
  const [route, setRoute] = useState(() => (navigationRef.isReady() ? navigationRef.getCurrentRoute() : undefined));
  useEffect(() => navigationRef.addListener('state', () => setRoute(navigationRef.getCurrentRoute())), []);
  if (!route || OUTSIDE.has(route.name)) return { track: null, level: 0 };
  const params = (route.params ?? {}) as { room?: string; bookId?: string; id?: string };
  const bookId = params.bookId ?? (params.id && route.name !== 'Debate' && route.name !== 'VisitorIdea' && route.name !== 'Brought' ? bookIdOf(params.id) : undefined);
  const room = params.room ?? (bookId ? byId.get(bookId)?.category : undefined) ?? (route.name === 'Debate' ? debates.find((d) => d.id === params.id)?.room : undefined);
  return { track: musicFor(room), level: READING.has(route.name) ? BESIDE_WORDS : IN_ROOM };
}

/**
 * Quiet music in the rooms: one piece for each room, the reception's everywhere else. It steps aside for the audio guide and the talks.
 * Still to do for the phone app: the audio guide asks to be heard with the phone on silent (NarratorProvider), and the
 * phone's audio mode is shared, so the music would play on silent too. G wants it silent then; settle it with the phone build.
 */
export function MusicKeeper() {
  const { on, busy } = useMusic();
  const { speaking } = useNarrator();
  const here = useHere();
  const player = useRef<AudioPlayer | null>(null);
  const playing = useRef<string | null>(null);
  /** Where each piece was, so coming back to a room goes on from there. */
  const places = useRef(new Map<string, number>());
  const fade = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const wanted = useRef<{ track: Track | null; level: number }>({ track: null, level: 0 });

  useEffect(() => setBusy('guide', !!speaking), [speaking]);

  const target = on && !busy && !speaking ? here : { track: here.track, level: 0 };
  wanted.current = target;

  useEffect(() => {
    const ramp = (to: number, ms: number, then?: () => void) => {
      const p = player.current;
      clearInterval(fade.current);
      if (!p) return then?.();
      if (fixedVolume) {
        if (to === 0) p.pause();
        else p.play();
        return then?.();
      }
      const from = p.volume;
      const steps = Math.max(1, Math.round(ms / 50));
      let step = 0;
      fade.current = setInterval(() => {
        step++;
        p.volume = from + ((to - from) * step) / steps;
        if (step >= steps) {
          clearInterval(fade.current);
          if (to === 0) p.pause();
          then?.();
        }
      }, 50);
    };
    const start = (track: Track, level: number) => {
      try {
        if (!player.current) {
          player.current = createAudioPlayer(track.source);
        } else {
          places.current.set(playing.current!, player.current.currentTime);
          player.current.replace(track.source);
        }
        const p = player.current;
        p.loop = true;
        p.volume = fixedVolume ? 1 : 0;
        const at = places.current.get(track.id);
        if (at) p.seekTo(at).catch(() => {});
        playing.current = track.id;
        p.play();
        ramp(level, FADE_IN);
      } catch {
        // The museum is as good in silence
      }
    };

    const { track, level } = target;
    if (!track || level === 0) {
      ramp(0, FADE_OUT);
      return;
    }
    if (playing.current !== track.id) {
      if (player.current?.playing) ramp(0, FADE_OUT, () => start(track, level));
      else start(track, level);
      return;
    }
    const p = player.current!;
    if (!p.playing) p.play();
    ramp(level, p.volume === 0 ? FADE_IN : 600);
  }, [target.track, target.level]);

  // A browser plays nothing until the visitor's first tap, so try again then
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const retry = () => {
      const p = player.current;
      if (p && !p.playing && wanted.current.track && wanted.current.level > 0) {
        p.play();
      }
    };
    document.addEventListener('pointerdown', retry, true);
    document.addEventListener('keydown', retry, true);
    return () => {
      document.removeEventListener('pointerdown', retry, true);
      document.removeEventListener('keydown', retry, true);
    };
  }, []);

  useEffect(
    () => () => {
      clearInterval(fade.current);
      player.current?.remove();
    },
    [],
  );
  return null;
}
