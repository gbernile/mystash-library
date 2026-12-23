// Builds a self-contained web version in dist/: the app plus its own copy of the library, with
// only relative addresses, so it can be hosted in any folder. Run: npm run web:preview
// Every deck and book is a file of its own, so opening an idea fetches only what it needs.
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { DEPTH } from '../../match/meaning.mjs';

/** The languages of src/i18n/languages.ts besides English. A test compares the two. */
const LANGUAGES = ['it', 'es', 'ru', 'fr', 'de'];

const app = fileURLToPath(new URL('../', import.meta.url));
const root = fileURLToPath(new URL('../../', import.meta.url));
const dist = join(app, 'dist');

execSync('npx expo export --platform web --clear', {
  cwd: app,
  stdio: 'inherit',
  env: { ...process.env, EXPO_PUBLIC_LIBRARY_BASE: './library' },
});

// Expo nests assets under their source paths and links them from the site root. Flatten and relink.
const files = readdirSync(join(dist, 'assets'), { recursive: true, withFileTypes: true }).filter((f) => f.isFile());
mkdirSync(join(dist, 'media'));
// The navigation library brings header icons this app never shows
const unused = /^(back|clear|close|search)-icon/;
for (const file of files.filter((f) => !unused.test(f.name))) renameSync(join(file.parentPath, file.name), join(dist, 'media', file.name));
rmSync(join(dist, 'assets'), { recursive: true });

const scripts = join(dist, '_expo/static/js/web');
const bundle = readdirSync(scripts).find((name) => name.endsWith('.js'));
const code = readFileSync(join(scripts, bundle), 'utf8').replace(/(["'])\/assets\/([^"']+)\1/g, (_, q, path) => `${q}./media/${basename(path)}${q}`);
// A new name for each version, so browsers never show an old one
const appFile = `app-${createHash('sha256').update(code).digest('hex').slice(0, 10)}.js`;
writeFileSync(join(dist, appFile), code);
rmSync(join(dist, '_expo'), { recursive: true });

const { books, webUrl } = JSON.parse(readFileSync(join(root, 'catalog.json'), 'utf8'));
// What a search result or a shared link says
const words = 'Short ideas from classic books, hung in a museum of paintings. Choose a room, stop at a picture, and read a few minutes a day.';
const about = [
  `<meta name="description" content="${words}">`,
  '<meta property="og:type" content="website">',
  '<meta property="og:title" content="The Museum of Human Ideas">',
  `<meta property="og:description" content="${words}">`,
  `<meta property="og:url" content="${webUrl}/">`,
  `<meta property="og:image" content="${webUrl}/share.jpg">`,
  '<meta name="twitter:card" content="summary_large_image">',
]
  .map((tag) => `\n    ${tag}`)
  .join('');
cpSync(join(app, 'assets/museum/hall.jpg'), join(dist, 'share.jpg'));
cpSync(join(root, 'index.html'), join(dist, 'privacy.html'));

const page = join(dist, 'index.html');
writeFileSync(
  page,
  readFileSync(page, 'utf8')
    .replace(/<script src="[^"]*\.js"/, () => `<script src="./${appFile}"`)
    .replace('href="/', 'href="./')
    .replace(
      /<title>.*<\/title>/,
      () => `<title>The Museum of Human Ideas</title>${about}`,
    ),
);

const compact = (file) => JSON.stringify(JSON.parse(readFileSync(file, 'utf8')));
const library = join(dist, 'library');
mkdirSync(library);
cpSync(join(root, 'catalog.json'), join(library, 'catalog.json'));
for (const list of ['talks.json', 'contributions.json']) cpSync(join(root, list), join(library, list));
mkdirSync(join(library, 'decks'));
for (const { id } of books) writeFileSync(join(library, 'decks', `${id}.json`), compact(join(root, 'decks', `${id}.json`)));
// Each language has its translated books, the list of them, and the words of the lecture hall. Where nothing is translated
// yet the lists are empty, so that nobody's browser asks for a file that isn't there.
mkdirSync(join(library, 'talks'));
for (const language of LANGUAGES) {
  const from = join(root, 'decks', language);
  const to = join(library, 'decks', language);
  mkdirSync(to);
  const known = existsSync(join(from, 'index.json')) ? JSON.parse(readFileSync(join(from, 'index.json'), 'utf8')).books : {};
  const translated = books.filter(({ id }) => known[id] && existsSync(join(from, `${id}.json`)));
  for (const { id } of translated) writeFileSync(join(to, `${id}.json`), compact(join(from, `${id}.json`)));
  writeFileSync(join(to, 'index.json'), JSON.stringify({ language, books: Object.fromEntries(translated.map(({ id }) => [id, known[id]])) }));
  const hall = join(root, 'talks', `${language}.json`);
  writeFileSync(join(library, 'talks', `${language}.json`), existsSync(hall) ? compact(hall) : '{}');
}
cpSync(join(root, 'art'), join(library, 'art'), { recursive: true });

// "Match my content": the reader, and every idea as it reads them, in one file
const match = join(dist, 'match');
mkdirSync(match);
for (const file of ['meaning.mjs', 'worker.mjs']) cpSync(join(root, 'match', file), join(match, file));
for (const file of ['ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']) cpSync(join(app, 'node_modules/onnxruntime-web/dist', file), join(match, file));
const named = (name, end, bytes) => {
  const file = `${name}-${createHash('sha256').update(bytes).digest('hex').slice(0, 10)}${end}`;
  writeFileSync(join(match, file), bytes);
  return file;
};
const model = readFileSync(join(root, 'match/model/model.onnx'));
const ideas = books.map(({ id }) => readFileSync(join(root, 'match/ideas', `${id}.bin`)));
writeFileSync(
  join(match, 'files.json'),
  JSON.stringify({
    model: named('model', '.onnx', model),
    size: model.length,
    vocabulary: named('words', '.txt', readFileSync(join(root, 'match/model/vocab.txt'))),
    ideas: named('ideas', '.bin', Buffer.concat(ideas)),
    books: books.map(({ id }, i) => ({ id, count: ideas[i].length / DEPTH })),
  }),
);

// Whole books, for the ones the app can open
mkdirSync(join(library, 'books/reader'), { recursive: true });
for (const { id } of books.filter((b) => b.fullText)) {
  const index = compact(join(root, 'books/reader', `${id}.json`));
  writeFileSync(join(library, 'books/reader', `${id}.json`), index);
  for (const file of JSON.parse(index).files) cpSync(join(root, 'books', file), join(library, 'books', file));
}
