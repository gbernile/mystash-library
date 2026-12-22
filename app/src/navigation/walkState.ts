import type { Walk } from './routes';

/** What the browser remembers beside an address: which walk the visitor was on. It never travels with a shared link. */
export const walkState = (place: { params?: unknown }) => ({ walk: (place.params as { walk?: Walk } | undefined)?.walk });

/** Puts the remembered walk back into a place read from an address. */
export function withWalk<P extends { params?: unknown }>(place: P, state: unknown): P {
  const walk = (state as { walk?: unknown } | null)?.walk;
  const params = place.params as { walk?: Walk } | undefined;
  return params?.walk === 'book' && (walk === 'today' || walk === 'kept') ? { ...place, params: { ...params, walk } } : place;
}
