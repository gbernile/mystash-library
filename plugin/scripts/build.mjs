// Turns catalog.json and decks/ into what the plugin serves: a search index and one file per book.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

import { rootsOf } from '../src/words.ts';

const root = new URL('../../', import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, root), 'utf8'));

const catalog = read('catalog.json');
const rooms = [...new Set(catalog.books.map((book) => book.category))].map((name) => ({ name, sections: catalog.sections?.[name] ?? [] }));
const library = { webUrl: catalog.webUrl, rooms, books: [], ideas: [], words: {} };
const words = new Map();

const generated = new URL('../src/generated/', import.meta.url);
const decks = new URL('../public/decks/', import.meta.url);
for (const folder of [generated, decks]) {
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
}

for (const { id, title, author, category, section } of catalog.books) {
  const cards = read(`decks/${id}.json`);
  const book = library.books.push({ id, title, author, room: category, section }) - 1;
  for (const card of cards) {
    const idea = library.ideas.push({ id: card.id, headline: card.headline, takeaway: card.takeaway, book, noNews: card.echoEnabled === true ? undefined : true }) - 1;
    const weights = new Map();
    const count = (text, weight) => rootsOf(text).forEach((word) => weights.set(word, (weights.get(word) ?? 0) + weight));
    count(card.headline, 4);
    count(card.keywords.join(' '), 4);
    count(`${title} ${author} ${category} ${section ?? ''}`, 2);
    count(card.takeaway, 2);
    count(card.insight, 2);
    count(card.sourceQuote, 1);
    for (const [word, weight] of weights) words.set(word, [...(words.get(word) ?? []), idea, weight]);
  }
  const kept = cards.map(({ id, headline, insight, takeaway, deepDive, sourceQuote, sourceCitation, sourceUrl }) => ({ id, headline, insight, takeaway, deepDive, sourceQuote, sourceCitation, sourceUrl }));
  writeFileSync(new URL(`${id}.json`, decks), JSON.stringify(kept));
}
library.words = Object.fromEntries([...words].sort(([a], [b]) => (a < b ? -1 : 1)));

// JSON.parse on a string starts much faster than the same data written as JavaScript
writeFileSync(new URL('library.js', generated), `export const library = JSON.parse(${JSON.stringify(JSON.stringify(library))});\n`);
writeFileSync(new URL('library.d.ts', generated), `import type { Library } from '../types.ts';\nexport declare const library: Library;\n`);
console.log(`${library.books.length} books, ${library.ideas.length} ideas, ${words.size} words`);
