import type { Book, Card } from '../content/types';
import { language, phrase, t, type Language } from '../i18n/index.ts';
import { hashFor } from '../navigation/hash.ts';
import type { Story } from '../sources/types';

/** Ways to begin, for a visitor who doesn't know what to ask. */
export const OPENERS = [phrase('Give me an example from everyday life'), phrase('What would a critic say?'), phrase('What was happening when this was written?')];

export const STORY_OPENER = phrase('What does this idea help me see in this story?');

/** Sends the reader's AI to look for a story itself. Offered only at the window, which grave ideas don't have. */
export const NEWS_OPENER = phrase('Find a story in this week’s news that this idea helps explain');

/** For visitors whose AI has the museum plugin, and so can look beyond this one idea. */
const MUSEUM_OPENERS = [phrase('Which ideas in the museum disagree with this one?'), phrase('Plan a short museum visit that starts here'), phrase('Where else in the museum does this idea turn up?')];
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

export const MUSEUM_NEWS_OPENER = phrase('Pair three ideas from the museum with this week’s news');

/** Ways to begin, by where the visitor is and whether their AI has the museum plugin. At the window, the first is already filled in. */
export function openersFor({ atWindow, story, plugin }: { atWindow?: boolean; story?: boolean; plugin: boolean }): string[] {
  if (!atWindow) return (plugin ? MUSEUM_OPENERS : OPENERS).map((one) => t(one));
  return [...(story ? [STORY_OPENER] : []), NEWS_OPENER, ...(plugin ? [MUSEUM_NEWS_OPENER] : [])].map((one) => t(one));
}

const SEARCH_NEWS =
  phrase('Search the web for a real story from the past seven days, from a trusted news source, and give its headline, source, date and link. Choose a calm subject such as science, work, technology, nature or the arts, not a death, a disaster, a war, a crime or party politics. If you can’t search the web, or nothing fits well, say so and don’t invent a story. Say where the comparison breaks down.');

const LINK_ALL = phrase('Link every idea and room you mention, with the links the museum gives you. If you can’t reach the museum, tell me, and don’t guess what it holds.');

/** The visitor's language as an AI should be told it, in English until the dictionary has a word for it. */
const NAMES: Record<Language, string> = { en: phrase('English'), it: phrase('Italian'), es: phrase('Spanish'), ru: phrase('Russian'), fr: phrase('French'), de: phrase('German') };
export const languageName = () => t(NAMES[language()]);

const answerIn = (n: number) => t('Please answer in plain, modern {language}, in about {n} words.', { language: languageName(), n });

/** The passage word for word, and beside it the museum's translation if that is what the visitor has been reading. */
const wordsOf = ({ sourceCitation, sourceQuote, original }: Card) =>
  [t('The original words, from {citation}: “{quote}”', { citation: sourceCitation, quote: original ?? sourceQuote }), original && t('The museum’s translation: “{quote}”', { quote: sourceQuote })].filter(Boolean).join('\n');

type Subject = { card: Card; book: Book; story?: Pick<Story, 'title' | 'source' | 'url'>; webUrl?: string; plugin?: boolean };

const linkTo = (card: Card, webUrl?: string) =>
  webUrl?.startsWith('https://') && `${webUrl.replace(/[#/]*$/, '')}/#${hashFor({ name: 'Idea', params: { id: card.id, walk: 'book' } })}`;

/** Everything an AI app needs to answer, in one message the reader can also read and change. */
export function messageFor(question: string, { card, book, story: inView, webUrl, plugin }: Subject): string {
  const findStory = question.includes(t(NEWS_OPENER)) || question.includes(t(MUSEUM_NEWS_OPENER));
  const story = findStory ? undefined : inView;
  const link = linkTo(card, webUrl);
  return [
    question.trim(),
    t('I’m reading about an idea from {book}, by {author}.', { book: book.title, author: book.author }),
    `${t('The idea:')} ${card.headline}\n${card.insight}\n${card.takeaway}`,
    wordsOf(card),
    link && `${t('This idea in the museum:')} ${link}`,
    plugin
      ? [t('Use the Museum of Human Ideas, which I’ve added to you as a plugin or connector.'), t('This idea’s ID there is {id}.', { id: card.id }), t(LINK_ALL)].join(' ')
      : link && t('If you mention the museum, use only that link. Don’t guess others.'),
    story && `${t('A recent news story:')} “${story.title}” (${story.source})\n${story.url}`,
    findStory && t(SEARCH_NEWS),
    [
      answerIn(plugin ? 200 : 120),
      plugin
        ? findStory
          ? t('From the book, quote only the words above or quotations the museum gives you, and say when you aren’t sure or when scholars disagree.')
          : t('Quote only the words above or quotations the museum gives you, and say when you aren’t sure or when scholars disagree.')
        : findStory
          ? t('From the book, quote only the words above, and say when you aren’t sure or when scholars disagree.')
          : t('Quote only the words above, and say when you aren’t sure or when scholars disagree.'),
      story && t('You may only know the headline, so don’t guess at details, and say where the comparison breaks down.'),
    ]
      .filter(Boolean)
      .join(' '),
  ]
    .filter(Boolean)
    .join('\n\n');
}

/** Ways to begin at the reception, where no idea is open. */
export const deskOpeners = (plugin: boolean) =>
  plugin
    ? [t('Plan a short museum visit about patience'), t('What does the museum have on money and happiness?'), t('Find two ideas that disagree about government')]
    : [t('What do today’s three ideas have in common?'), t('Which of them could help me this week, and how?'), t('Where would their authors disagree?')];

export const deskNewsOpener = (plugin: boolean) => (plugin ? t(MUSEUM_NEWS_OPENER) : t('Find a story in this week’s news that one of these ideas helps explain'));

type Desk = { ideas?: { card: Card; book: Book }[]; webUrl?: string; plugin: boolean; news?: boolean };

/** A question asked at the reception. With the plugin, the AI looks ideas up itself; otherwise the day's ideas go with it. */
export function deskMessageFor(question: string, { ideas = [], webUrl, plugin, news }: Desk): string {
  const handed = plugin ? [] : ideas;
  const site = webUrl?.startsWith('https://') && webUrl;
  return [
    question.trim(),
    plugin
      ? `${t('Use the Museum of Human Ideas, which I’ve added to you as a plugin or connector.')} ${t(LINK_ALL)}`
      : `${t('I’m visiting the Museum of Human Ideas{address}, which shows ideas from classic books.', { address: site ? ` (${site})` : '' })} ${handed.length > 1 ? t('These are the ideas I’m asking about:') : t('This is the idea I’m asking about:')}`,
    ...handed.map(({ card, book }) =>
      [
        `${card.headline} (${t('{book}, by {author}', { book: book.title, author: book.author })})`,
        card.insight,
        card.takeaway,
        wordsOf(card),
        linkTo(card, webUrl) && `${t('In the museum:')} ${linkTo(card, webUrl)}`,
      ]
        .filter(Boolean)
        .join('\n'),
    ),
    !plugin && site && t('Link each idea you mention, using only its link above. Don’t guess other museum links.'),
    news && t(SEARCH_NEWS),
    `${answerIn(200)} ${
      plugin
        ? t('From the books, quote only quotations the museum gives you, and say when you aren’t sure or when scholars disagree.')
        : t('From the books, quote only the words above, and say when you aren’t sure or when scholars disagree.')
    }`,
  ]
    .filter(Boolean)
    .join('\n\n');
}
