import type { Book, Card } from '../content/types';
import { hashFor } from '../navigation/hash.ts';
import type { Story } from '../sources/types';

/** Ways to begin, for a visitor who doesn't know what to ask. */
export const OPENERS = ['Give me an example from everyday life', 'What would a critic say?', 'What was happening when this was written?'];

export const STORY_OPENER = 'What does this idea help me see in this story?';

type Subject = { card: Card; book: Book; story?: Pick<Story, 'title' | 'source' | 'url' | 'sample'>; webUrl?: string };

/** Everything an AI app needs to answer, in one message the reader can also read and change. */
export function messageFor(question: string, { card, book, story, webUrl }: Subject): string {
  return [
    question.trim(),
    `I’m reading about an idea from ${book.title}, by ${book.author}.`,
    `The idea: ${card.headline}\n${card.insight}\n${card.takeaway}`,
    `The original words (${card.sourceCitation}): “${card.sourceQuote}”`,
    webUrl?.startsWith('https://') && `This idea in the museum: ${webUrl.replace(/[#/]*$/, '')}/#${hashFor({ name: 'Idea', params: { id: card.id, walk: 'book' } })}`,
    story && `${story.sample ? 'An invented news story' : 'A story in the news today'}: “${story.title}”${story.sample ? '' : ` (${story.source})`}${story.url ? `\n${story.url}` : ''}`,
    `Please answer in plain, modern English, in about 120 words. Quote only the words above, and say when you aren’t sure or when scholars disagree.${
      story ? ' You may only know the headline, so don’t guess at details, and say where the comparison breaks down.' : ''
    }`,
  ]
    .filter(Boolean)
    .join('\n\n');
}
