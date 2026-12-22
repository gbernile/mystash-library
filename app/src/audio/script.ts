import type { Book, Card } from '../content/types';

/** What the audio guide says for one idea, sentence by sentence, so it can pause and carry on. */
export function scriptFor(card: Pick<Card, 'headline' | 'insight' | 'takeaway'>, book: Pick<Book, 'author' | 'shortTitle'>) {
  const headline = /[.!?]$/.test(card.headline) ? card.headline : `${card.headline}.`;
  return [headline, `${book.author}, ${book.shortTitle}.`, ...sentences(card.insight), ...sentences(card.takeaway)];
}

/** Splits after . ! or ? when a new sentence follows, but not after initials and titles such as "J. S." or "Dr." */
export function sentences(text: string) {
  const parts: string[] = [];
  for (const piece of text.trim().split(/(?<=[.!?]["”’)]?)\s+(?=["“‘(]?[A-Z0-9])/)) {
    const before = parts.at(-1);
    if (before && /(?:^|\s)(?:[A-Z]|Mr|Mrs|Ms|Dr|St|No|vs)\.$/.test(before)) parts[parts.length - 1] = `${before} ${piece}`;
    else if (piece) parts.push(piece);
  }
  return parts;
}

export type Voice = { identifier: string; name: string; language: string; quality?: string };

/** The most natural English voice on the device, if one stands out. */
export function bestVoice(voices: Voice[]) {
  const rank = (v: Voice) =>
    (/enhanced|premium|natural|neural/i.test(`${v.quality} ${v.name}`) ? 4 : 0) + (/google/i.test(v.name) ? 2 : 0) + (/^en[-_](GB|US)/i.test(v.language) ? 1 : 0);
  const [best] = voices.filter((v) => /^en\b|^en[-_]/i.test(v.language)).sort((a, b) => rank(b) - rank(a));
  return best && rank(best) > 1 ? best : undefined;
}
