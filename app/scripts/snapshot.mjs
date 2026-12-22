// Refreshes the copy of the library that ships inside the app, so the first launch works offline:
// the catalogue, the list of paintings, and one card each from ten books. Run: npm run snapshot
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const out = fileURLToPath(new URL('../src/content/bundled/', import.meta.url));
const read = (path) => JSON.parse(readFileSync(root + path, 'utf8'));

const WELCOME_BOOKS = [
  'meditations', 'shortness-of-life', 'art-of-war', 'self-reliance', 'wealth-of-nations',
  'chemical-history-candle', 'origin-of-species', 'aesops-fables', 'south', 'walden',
];

mkdirSync(out, { recursive: true });
writeFileSync(out + 'catalog.json', JSON.stringify(read('catalog.json')));
writeFileSync(out + 'art.json', JSON.stringify(read('art/art.json')));
writeFileSync(out + 'welcome-cards.json', JSON.stringify(WELCOME_BOOKS.map((id) => read(`decks/${id}.json`)[0])));
