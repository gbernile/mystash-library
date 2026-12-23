// Prepares every registered idea for "Match my content": writes ideas/<book>.bin, and in ideas.json which text each was made from.
// Only books whose text changed are read again. `npm run snapshot` in app/ runs it.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { DEPTH, pack, reader, readings } from './meaning.mjs';

const here = fileURLToPath(new URL('./', import.meta.url));
const root = fileURLToPath(new URL('../', import.meta.url));
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));

export const deckOf = (id) => json(`${root}decks/${id}.json`);
export const versionOf = (cards) => createHash('sha256').update(JSON.stringify(cards.map(readings))).digest('hex').slice(0, 12);

const save = (made) => writeFileSync(`${here}ideas.json`, JSON.stringify(Object.fromEntries(Object.entries(made).sort(([a], [b]) => (a < b ? -1 : 1))), null, 1) + '\n');

export async function prepareIdeas() {
  const { books } = json(`${root}catalog.json`);
  const made = existsSync(`${here}ideas.json`) ? json(`${here}ideas.json`) : {};
  mkdirSync(`${here}ideas`, { recursive: true });
  const old = books.map(({ id }) => ({ id, cards: deckOf(id) })).filter(({ id, cards }) => made[id] !== versionOf(cards) || !existsSync(`${here}ideas/${id}.bin`));
  if (old.length) {
    const ort = createRequire(`${root}app/package.json`)('onnxruntime-web/wasm');
    const read = await reader(ort, readFileSync(`${here}model/model.onnx`), readFileSync(`${here}model/vocab.txt`, 'utf8'));
    for (const { id, cards } of old) {
      const packed = new Int8Array(cards.length * DEPTH);
      for (const [i, card] of cards.entries()) {
        const [says, suggests] = readings(card);
        packed.set(pack([await read(says), await read(suggests)]), i * DEPTH);
      }
      writeFileSync(`${here}ideas/${id}.bin`, packed);
      made[id] = versionOf(cards);
      // Saved after each book, so a run that is cut short goes on where it stopped
      save(made);
    }
  }
  const kept = new Set(books.map(({ id }) => id));
  for (const file of readdirSync(`${here}ideas`)) if (!kept.has(file.replace(/\.bin$/, ''))) rmSync(`${here}ideas/${file}`);
  for (const id of Object.keys(made)) if (!kept.has(id)) delete made[id];
  save(made);
  return old.length;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(`${await prepareIdeas()} books prepared`);
