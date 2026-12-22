import type { Card } from './types';

/** Curly quotes and apostrophes, as in the rest of the museum. Many decks are written with straight ones. */
export function curly(text: string): string {
  return text
    .replace(/(^|[\s([{—–\-/“‘"'])"(?=\S)/g, '$1“')
    .replace(/"/g, '”')
    // A few words lose their first letters, and that mark is an apostrophe
    .replace(/(^|[^\p{L}\d])['‘](?=(?:tis|twas|twere|twill|twixt|tween|gainst|neath)\b|\d\ds?\b)/giu, '$1’')
    .replace(/(^|[\s([{—–\-/“])'(?=\S)/g, '$1‘')
    .replace(/'/g, '’');
}

/** A card's words as they are shown and read aloud. */
export const typeset = (card: Card): Card => ({
  ...card,
  headline: curly(card.headline),
  insight: curly(card.insight),
  takeaway: curly(card.takeaway),
  sourceQuote: curly(card.sourceQuote),
  sourceCitation: curly(card.sourceCitation),
  deepDive: curly(card.deepDive),
  bridgePrompt: curly(card.bridgePrompt),
  quiz: card.quiz && { ...card.quiz, question: curly(card.quiz.question), options: card.quiz.options.map(curly) },
});
