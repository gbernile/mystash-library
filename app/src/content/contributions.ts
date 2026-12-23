import type { News } from '../sources/types';
import type { ArtManifest, Artwork, Book, Card } from './types';

/** A classic idea that a visitor brought and the museum chose to hang, from contributions.json. */
export type VisitorIdea = {
  /** Such as visitor-001. Its picture has the same name in art/. */
  id: string;
  /** The open half of the code its contributor's device kept: how that device knows its own idea. */
  ref: string;
  headline: string;
  insight: string;
  takeaway: string;
  author: string;
  work: string;
  quote: string;
  /** Where the quotation stands and in which edition. */
  citation: string;
  link: string;
  /** Why it matters today. */
  today: string;
  quiz?: Card['quiz'];
  room: string;
  /** The book here that it comes from, if the museum has it. */
  book?: string;
  /** As the contributor wants it on the plaque. */
  name: string;
  art?: Artwork;
};

/** A news story that a visitor offered for an idea, checked and chosen by the museum. */
export type VisitorStory = { ref: string; card: string; title: string; source: string; url: string; day: string; name: string };

const filled = (...texts: unknown[]) => texts.every((text) => typeof text === 'string' && text);
const isIdea = (x: Partial<VisitorIdea> | null): x is VisitorIdea =>
  !!x && /^visitor-\d{3,}$/.test(x.id ?? '') && filled(x.ref, x.headline, x.insight, x.takeaway, x.author, x.work, x.quote, x.citation, x.link, x.today, x.room, x.name);
const isStory = (x: Partial<VisitorStory> | null): x is VisitorStory => !!x && filled(x.ref, x.card, x.title, x.source, x.day, x.name) && /^https:\/\//i.test(x.url ?? '');

/** The newest first. */
export function contributionsIn(file: unknown): { visitorIdeas: VisitorIdea[]; visitorStories: VisitorStory[] } {
  const { ideas, stories } = (file ?? {}) as { ideas?: Partial<VisitorIdea>[]; stories?: Partial<VisitorStory>[] };
  return {
    visitorIdeas: (Array.isArray(ideas) ? ideas : []).filter(isIdea).reverse(),
    visitorStories: (Array.isArray(stories) ? stories : []).filter(isStory).reverse(),
  };
}

export const withPictures = (ideas: VisitorIdea[], { works }: ArtManifest) => ideas.map((idea) => ({ ...idea, art: works[idea.id] }));

/** Paintings are hung by book; for the wall, a visitor's idea is a book with one page. */
export const asBook = ({ id, headline, name, room, art }: VisitorIdea): Book => ({ id, title: headline, shortTitle: headline, author: name, category: room, cardCount: 1, deckUrl: '', art });

/** A story a person chose and checked stays longer than an automatic one. */
const STAYS = 60 * 24 * 60 * 60 * 1000;

/** The news with visitors' stories in front. */
export function withStories(news: News, offered: VisitorStory[], now = Date.now()): News {
  const stories = [...news.stories];
  const matches = { ...news.matches };
  for (const { ref, card, title, source, url, day, name } of offered) {
    if (!(now - Date.parse(day) < STAYS)) continue;
    stories.push({ id: ref, title, source, url, by: name });
    matches[card] = [ref, ...(matches[card] ?? [])];
  }
  return { stories, matches };
}
