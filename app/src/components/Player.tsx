import type { Film } from '../content/talks';

/** The phone app opens a talk at TED or YouTube. A player inside the app needs a web view, to be added with the phone build. */
export const playsHere = false;

export function Player(_: { film: Film }) {
  return null;
}
