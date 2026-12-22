import type { Book, Card } from '../content/types';
import { hashFor } from '../navigation/hash.ts';
import type { Story } from '../sources/types';

/** Ways to begin, for a visitor who doesn't know what to ask. */
export const OPENERS = ['Give me an example from everyday life', 'What would a critic say?', 'What was happening when this was written?'];

export const STORY_OPENER = 'What does this idea help me see in this story?';

/** Sends the reader's AI to look for a story itself. Offered only at the window, which grave ideas don't have. */
export const NEWS_OPENER = 'Find a story in this week’s news that this idea helps explain';

type Subject = { card: Card; book: Book; story?: Pick<Story, 'title' | 'source' | 'url' | 'sample'>; webUrl?: string };

/** Everything an AI app needs to answer, in one message the reader can also read and change. */
export function messageFor(question: string, { card, book, story: inView, webUrl }: Subject): string {
  const findStory = question.includes(NEWS_OPENER);
  const story = findStory ? undefined : inView;
  return [
    question.trim(),
    `I’m reading about an idea from ${book.title}, by ${book.author}.`,
    `The idea: ${card.headline}\n${card.insight}\n${card.takeaway}`,
    `The original words (${card.sourceCitation}): “${card.sourceQuote}”`,
    webUrl?.startsWith('https://') && `This idea in the museum: ${webUrl.replace(/[#/]*$/, '')}/#${hashFor({ name: 'Idea', params: { id: card.id, walk: 'book' } })}`,
    story && `${story.sample ? 'An invented news story' : 'A story in the news today'}: “${story.title}”${story.sample ? '' : ` (${story.source})`}${story.url ? `\n${story.url}` : ''}`,
    findStory &&
      'Search the web for a real story from the past seven days, from a trusted news source, and give its headline, source, date and link. Choose a calm subject such as science, work, technology, nature or the arts, not a death, a disaster, a war, a crime or party politics. If you can’t search the web, or nothing fits well, say so and don’t invent a story. Say where the comparison breaks down.',
    `Please answer in plain, modern English, in about 120 words. ${findStory ? 'From the book, quote' : 'Quote'} only the words above, and say when you aren’t sure or when scholars disagree.${
      story ? ' You may only know the headline, so don’t guess at details, and say where the comparison breaks down.' : ''
    }`,
  ]
    .filter(Boolean)
    .join('\n\n');
}
