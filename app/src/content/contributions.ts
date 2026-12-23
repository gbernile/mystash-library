import type { ArtManifest, Artwork, Book } from './types';

/** An idea by a visitor that the museum chose to hang, from contributions.json. */
export type VisitorIdea = {
  /** Such as visitor-001. Its picture has the same name in art/. */
  id: string;
  /** The open half of the code its author's device kept: how that device knows its own idea. */
  ref: string;
  headline: string;
  insight: string;
  takeaway?: string;
  room: string;
  /** What set it off, in the author's words. */
  spark?: string;
  /** A book here that it goes with. */
  book?: string;
  /** As the author wants it on the label. */
  name: string;
  art?: Artwork;
};

const isIdea = (x: Partial<VisitorIdea> | null): x is VisitorIdea =>
  !!x && /^visitor-\d{3,}$/.test(x.id ?? '') && [x.ref, x.headline, x.insight, x.room, x.name].every((text) => typeof text === 'string' && text);

/** The newest first. */
export function visitorIdeasIn(file: unknown): VisitorIdea[] {
  const ideas = (file as { ideas?: Partial<VisitorIdea>[] } | null)?.ideas;
  return (Array.isArray(ideas) ? ideas : []).filter(isIdea).reverse();
}

export const withPictures = (ideas: VisitorIdea[], { works }: ArtManifest) => ideas.map((idea) => ({ ...idea, art: works[idea.id] }));

/** Paintings are hung by book; for the wall, a visitor's idea is a book with one page. */
export const asBook = ({ id, headline, name, room, art }: VisitorIdea): Book => ({ id, title: headline, shortTitle: headline, author: name, category: room, cardCount: 1, deckUrl: '', art });
