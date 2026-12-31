// Turns catalog.json and decks/ into what the plugin serves: a search index and one file per book.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

import { rootsOf, shardOf } from '../src/words.ts';

const root = new URL('../../', import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, root), 'utf8'));

const catalog = read('catalog.json');
const rooms = [...new Set(catalog.books.map((book) => book.category))].map((name) => ({ name, sections: catalog.sections?.[name] ?? [] }));
const library = { webUrl: catalog.webUrl, rooms, books: [], ideas: [], words: {} };
const words = new Map();

// The translations, so that a question in Italian, Spanish or French finds ideas too. Their words go to small files in
// public/words/, read only when a question needs them: the plugin itself must stay small for its free hosting.
const languages = (catalog.languages ?? []).filter((language) => {
  try {
    return Boolean(read(`decks/${language}/index.json`).books);
  } catch {
    return false;
  }
});
const translationOf = (language, id) => {
  try {
    return read(`decks/${language}/${id}.json`).cards ?? {};
  } catch {
    return {};
  }
};
const otherWords = new Map();
const wordsFolder = new URL('../public/words/', import.meta.url);

const generated = new URL('../src/generated/', import.meta.url);
const decks = new URL('../public/decks/', import.meta.url);
for (const folder of [generated, decks, wordsFolder]) {
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
}

for (const { id, title, author, category, section } of catalog.books) {
  const cards = read(`decks/${id}.json`);
  const translations = languages.map((language) => translationOf(language, id));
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
    const others = new Map();
    const countOther = (text, weight) => rootsOf(text ?? '').forEach((word) => others.set(word, (others.get(word) ?? 0) + weight));
    for (const translation of translations) {
      const words = translation[card.id];
      if (!words) continue;
      countOther(words.headline, 4);
      countOther(words.takeaway, 2);
      countOther(words.insight, 2);
    }
    for (const [word, weight] of others) otherWords.set(word, [...(otherWords.get(word) ?? []), idea, weight]);
  }
  const kept = cards.map(({ id, headline, insight, takeaway, deepDive, sourceQuote, sourceCitation, sourceUrl }) => ({ id, headline, insight, takeaway, deepDive, sourceQuote, sourceCitation, sourceUrl }));
  writeFileSync(new URL(`${id}.json`, decks), JSON.stringify(kept));
}
const shards = new Map();
for (const [word, uses] of otherWords) {
  const name = shardOf(word);
  if (!shards.has(name)) shards.set(name, {});
  shards.get(name)[word] = uses;
}
for (const [name, entries] of shards) writeFileSync(new URL(`${name}.json`, wordsFolder), JSON.stringify(entries));
library.words = Object.fromEntries([...words].sort(([a], [b]) => (a < b ? -1 : 1)));

// JSON.parse on a string starts much faster than the same data written as JavaScript
writeFileSync(new URL('library.js', generated), `export const library = JSON.parse(${JSON.stringify(JSON.stringify(library))});\n`);
writeFileSync(new URL('library.d.ts', generated), `import type { Library } from '../types.ts';\nexport declare const library: Library;\n`);
console.log(`${library.books.length} books, ${library.ideas.length} ideas, ${words.size} words; in ${languages.join(', ') || 'no other language'} ${otherWords.size} more words in ${shards.size} files`);
