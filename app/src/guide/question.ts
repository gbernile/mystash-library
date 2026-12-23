import type { Book, Card } from '../content/types';
import { hashFor } from '../navigation/hash.ts';
import type { Story } from '../sources/types';

/** Ways to begin, for a visitor who doesn't know what to ask. */
export const OPENERS = ['Give me an example from everyday life', 'What would a critic say?', 'What was happening when this was written?'];

export const STORY_OPENER = 'What does this idea help me see in this story?';

/** Sends the reader's AI to look for a story itself. Offered only at the window, which grave ideas don't have. */
export const NEWS_OPENER = 'Find a story in this week’s news that this idea helps explain';

/** For visitors whose AI has the museum plugin, and so can look beyond this one idea. */
const MUSEUM_OPENERS = ['Which ideas in the museum disagree with this one?', 'Plan a short museum visit that starts here', 'Where else in the museum does this idea turn up?'];
/** AI apps a link can open. Claude and ChatGPT fill in the message from the link; Gemini has no way to (checked December 2026), so it opens empty. */
export const AI_APPS = [
  { name: 'Claude', page: 'https://claude.ai/new', fills: true },
  { name: 'ChatGPT', page: 'https://chatgpt.com/', fills: true },
  { name: 'Gemini', page: 'https://gemini.google.com/app', fills: false },
] as const;
export type AiApp = (typeof AI_APPS)[number];

/** A longer link may arrive cut off, so the message is pasted instead. */
const LONGEST_LINK = 8000;

/** The link that opens an AI app, and whether the message is already in it. */
export function linkInto({ page, fills }: AiApp, message: string): { url: string; filled: boolean } {
  const url = `${page}?q=${encodeURIComponent(message)}`;
  return fills && url.length <= LONGEST_LINK ? { url, filled: true } : { url: page, filled: false };
}

export const MUSEUM_NEWS_OPENER = 'Pair three ideas from the museum with this week’s news';

/** Ways to begin, by where the visitor is and whether their AI has the museum plugin. At the window, the first is already filled in. */
export function openersFor({ atWindow, story, plugin }: { atWindow?: boolean; story?: boolean; plugin: boolean }): string[] {
  if (!atWindow) return plugin ? MUSEUM_OPENERS : OPENERS;
  return [...(story ? [STORY_OPENER] : []), NEWS_OPENER, ...(plugin ? [MUSEUM_NEWS_OPENER] : [])];
}

const SEARCH_NEWS =
  'Search the web for a real story from the past seven days, from a trusted news source, and give its headline, source, date and link. Choose a calm subject such as science, work, technology, nature or the arts, not a death, a disaster, a war, a crime or party politics. If you can’t search the web, or nothing fits well, say so and don’t invent a story. Say where the comparison breaks down.';

type Subject = { card: Card; book: Book; story?: Pick<Story, 'title' | 'source' | 'url'>; webUrl?: string; plugin?: boolean };

const linkTo = (card: Card, webUrl?: string) =>
  webUrl?.startsWith('https://') && `${webUrl.replace(/[#/]*$/, '')}/#${hashFor({ name: 'Idea', params: { id: card.id, walk: 'book' } })}`;

/** Everything an AI app needs to answer, in one message the reader can also read and change. */
export function messageFor(question: string, { card, book, story: inView, webUrl, plugin }: Subject): string {
  const findStory = question.includes(NEWS_OPENER) || question.includes(MUSEUM_NEWS_OPENER);
  const story = findStory ? undefined : inView;
  const link = linkTo(card, webUrl);
  return [
    question.trim(),
    `I’m reading about an idea from ${book.title}, by ${book.author}.`,
    `The idea: ${card.headline}\n${card.insight}\n${card.takeaway}`,
    `The original words, from ${card.sourceCitation}: “${card.sourceQuote}”`,
    link && `This idea in the museum: ${link}`,
    plugin
      ? `Use the Museum of Human Ideas, which I’ve added to you as a plugin or connector. This idea’s ID there is ${card.id}. Link every idea and room you mention, with the links the museum gives you. If you can’t reach the museum, tell me, and don’t guess what it holds.`
      : link && 'If you mention the museum, use only that link. Don’t guess others.',
    story && `A recent news story: “${story.title}” (${story.source})\n${story.url}`,
    findStory && SEARCH_NEWS,
    `Please answer in plain, modern English, in about ${plugin ? 200 : 120} words. ${findStory ? 'From the book, quote' : 'Quote'} only the words above${plugin ? ' or quotations the museum gives you' : ''}, and say when you aren’t sure or when scholars disagree.${
      story ? ' You may only know the headline, so don’t guess at details, and say where the comparison breaks down.' : ''
    }`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

/** Ways to begin at the reception, where no idea is open. */
export const deskOpeners = (plugin: boolean) =>
  plugin
    ? ['Plan a short museum visit about patience', 'What does the museum have on money and happiness?', 'Find two ideas that disagree about government']
    : ['What do today’s three ideas have in common?', 'Which of them could help me this week, and how?', 'Where would their authors disagree?'];

export const deskNewsOpener = (plugin: boolean) => (plugin ? MUSEUM_NEWS_OPENER : 'Find a story in this week’s news that one of these ideas helps explain');

type Desk = { ideas?: { card: Card; book: Book }[]; webUrl?: string; plugin: boolean; news?: boolean };

/** A question asked at the reception. With the plugin, the AI looks ideas up itself; otherwise the day's ideas go with it. */
export function deskMessageFor(question: string, { ideas = [], webUrl, plugin, news }: Desk): string {
  const handed = plugin ? [] : ideas;
  const site = webUrl?.startsWith('https://') && webUrl;
  return [
    question.trim(),
    plugin
      ? 'Use the Museum of Human Ideas, which I’ve added to you as a plugin or connector. Link every idea and room you mention, with the links the museum gives you. If you can’t reach the museum, tell me, and don’t guess what it holds.'
      : `I’m visiting the Museum of Human Ideas${site ? ` (${site})` : ''}, which shows ideas from classic books. ${handed.length > 1 ? 'These are the ideas I’m asking about' : 'This is the idea I’m asking about'}:`,
    ...handed.map(({ card, book }) =>
      [
        `${card.headline} (${book.title}, by ${book.author})`,
        card.insight,
        card.takeaway,
        `The original words, from ${card.sourceCitation}: “${card.sourceQuote}”`,
        linkTo(card, webUrl) && `In the museum: ${linkTo(card, webUrl)}`,
      ]
        .filter(Boolean)
        .join('\n'),
    ),
    !plugin && site && 'Link each idea you mention, using only its link above. Don’t guess other museum links.',
    news && SEARCH_NEWS,
    `Please answer in plain, modern English, in about 200 words. From the books, quote only ${plugin ? 'quotations the museum gives you' : 'the words above'}, and say when you aren’t sure or when scholars disagree.`,
  ]
    .filter(Boolean)
    .join('\n\n');
}
