import type { Routes, Walk } from './routes';

export type Place = { [K in keyof Routes]: { name: K; params: Routes[K] } }[keyof Routes];

const slug = (room: string) => room.toLowerCase().replace(/[^a-z0-9]+/g, '-');

const PLAIN = {
  plan: 'Plan',
  hall: 'Hall',
  debates: 'Debates',
  wall: 'Wall',
  'my-content': 'MyContent',
  contribute: 'Contribute',
  'bring-classic': 'Classic',
  collection: 'Collection',
  'what-you-bring': 'Bring',
  'what-you-take': 'Take',
  reception: 'Reception',
  topics: 'Topics',
  desk: 'Desk',
  language: 'Language',
  guide: 'Guide',
  match: 'Match',
  visitors: 'Book',
  about: 'About',
  closing: 'Closing',
  quiz: 'Quiz',
} as const;

/**
 * The part of the web address after #, so the browser's back button and shared links work.
 * It names the idea and never the walk: today's ideas and a collection mean nothing to someone else.
 */
export function hashFor(place: { name: string; params?: unknown }): string {
  const p = (place.params ?? {}) as Record<string, string>;
  switch (place.name) {
    case 'Room':
      return `room-${slug(p.room ?? '')}`;
    case 'Works':
      return `works-${slug(p.room ?? '')}`;
    case 'Ideas':
      return `ideas-${p.bookId}`;
    case 'Idea':
      return `idea-${p.id}`;
    case 'Listen':
      return `listen-book-${p.id}`;
    case 'Read':
      return p.card ? `passage-${p.card}` : `read-${p.bookId}`;
    case 'Contents':
      return `contents-${p.bookId}`;
    case 'Edition':
      return `edition-${p.bookId}`;
    case 'HallTopic':
      return `hall-${slug(p.room ?? '')}`;
    case 'Talk':
      return `talk-${p.bookId}`;
    case 'Debate':
      return `debate-${p.id}`;
    case 'VisitorIdea':
      return `${p.id}`;
    case 'Brought':
      return `brought-${p.ref}`;
    case 'OfferStory':
      return p.id ? `offer-${p.id}` : 'offer';
    case 'Window':
      return `window-${p.id}`;
    default:
      return Object.entries(PLAIN).find(([, name]) => name === place.name)?.[0] ?? '';
  }
}

export function placeFor(hash: string, rooms: string[]): Place {
  const text = hash.replace(/^#/, '');
  if (text in PLAIN) return { name: PLAIN[text as keyof typeof PLAIN], params: undefined };
  if (text === 'offer') return { name: 'OfferStory', params: {} };
  const cut = text.indexOf('-');
  const kind = text.slice(0, cut);
  const rest = text.slice(cut + 1);
  const room = rooms.find((r) => slug(r) === rest);
  if (kind === 'room' && room) return { name: 'Room', params: { room } };
  if (kind === 'works' && room) return { name: 'Works', params: { room } };
  if (kind === 'hall' && room) return { name: 'HallTopic', params: { room } };
  if (kind === 'talk') return { name: 'Talk', params: { bookId: rest } };
  if (kind === 'debate') return { name: 'Debate', params: { id: rest } };
  if (kind === 'visitor') return { name: 'VisitorIdea', params: { id: text } };
  if (kind === 'brought') return { name: 'Brought', params: { ref: rest } };
  if (kind === 'ideas') return { name: 'Ideas', params: { bookId: rest } };
  if (kind === 'idea') return { name: 'Idea', params: { id: rest, walk: 'book' } };
  // Addresses from before December 2026
  if (kind === 'today' || kind === 'kept') return { name: 'Idea', params: { id: rest, walk: kind } };
  const listen = /^(book|today|kept)-(.+)$/.exec(rest);
  if (kind === 'listen' && listen) return { name: 'Listen', params: { id: listen[2]!, walk: listen[1] as Walk } };
  if (kind === 'read') return { name: 'Read', params: { bookId: rest } };
  if (kind === 'passage') return { name: 'Read', params: { bookId: rest.replace(/-\d+$/, ''), card: rest } };
  if (kind === 'contents') return { name: 'Contents', params: { bookId: rest } };
  if (kind === 'edition') return { name: 'Edition', params: { bookId: rest } };
  if (kind === 'offer') return { name: 'OfferStory', params: { id: rest } };
  if (kind === 'window') return { name: 'Window', params: { id: rest } };
  return { name: 'Entrance', params: undefined };
}
