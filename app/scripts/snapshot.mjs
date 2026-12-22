// Refreshes the copy of the library that ships inside the app, so the first launch works offline:
// the catalogue and the lists of paintings, talks and visitors' ideas. The phone app also packs decks/ and the small paintings itself (src/content/builtIn.ts).
// First it dates catalog.json and gives every book the version of its deck, so installed apps know which decks to download again.
// Run after any change to catalog.json, talks.json, contributions.json, decks/ or art/: npm run snapshot
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { prepareIdeas } from '../../match/prepare.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const out = fileURLToPath(new URL('../src/content/bundled/', import.meta.url));
const read = (path) => JSON.parse(readFileSync(root + path, 'utf8'));

const catalog = read('catalog.json');
for (const book of catalog.books) {
  book.deckVersion = createHash('sha256').update(readFileSync(`${root}decks/${book.id}.json`)).digest('hex').slice(0, 8);
}
// Phones take the newer of two catalogues, so any change gets today's date
const undated = ({ updatedAt, ...rest }) => JSON.stringify(rest);
const last = JSON.parse(readFileSync(out + 'catalog.json', 'utf8'));
if (undated(last) !== undated(catalog)) catalog.updatedAt = new Date().toISOString().slice(0, 10);
writeFileSync(root + 'catalog.json', JSON.stringify(catalog, null, 2) + '\n');

mkdirSync(out, { recursive: true });
writeFileSync(out + 'catalog.json', JSON.stringify(catalog));
writeFileSync(out + 'art.json', JSON.stringify(read('art/art.json')));
for (const list of ['talks.json', 'contributions.json']) writeFileSync(out + list, JSON.stringify(read(list)));

// Ideas whose words changed are read again for "Match my content", about a second for each book
console.log(`Match my content: ${await prepareIdeas()} books read again`);
