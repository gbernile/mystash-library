// Builds a self-contained web version in dist/: the app plus its own copy of the library, with
// only relative addresses, so it can be hosted in any folder. Run: npm run web:preview
// Decks are packed into one file per room, and the books' lists of chapters into one file, to stay under hosting limits on the number of files.
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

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

const { books } = JSON.parse(readFileSync(join(root, 'catalog.json'), 'utf8'));
const rooms = [...new Set(books.map((b) => b.category))];
const packOf = Object.fromEntries(books.map((b) => [b.id, rooms.indexOf(b.category)]));
const unpack = `<script>
      {
        const packOf = ${JSON.stringify(packOf)};
        const packs = {};
        const load = window.fetch.bind(window);
        window.fetch = async (url, options) => {
          const book = /library\\/books\\/reader\\/(.+)\\.json$/.exec(String(url))?.[1];
          if (book) {
            packs.reader ??= load('./library/reader.json').then((r) => r.json());
            packs.reader.catch(() => delete packs.reader);
            return new Response(JSON.stringify((await packs.reader)[book]));
          }
          const id = /library\\/decks\\/(.+)\\.json$/.exec(String(url))?.[1];
          if (!(id in packOf)) return load(url, options);
          const n = packOf[id];
          packs[n] ??= load('./library/decks-' + n + '.json').then((r) => r.json());
          packs[n].catch(() => delete packs[n]);
          return new Response(JSON.stringify((await packs[n])[id]));
        };
      }
    </script>`;

const page = join(dist, 'index.html');
writeFileSync(
  page,
  readFileSync(page, 'utf8')
    .replace(/<script src="[^"]*\.js"/, () => `${unpack}\n  <script src="./${appFile}"`)
    .replace('href="/', 'href="./')
    .replace(
      /<title>.*<\/title>/,
      '<title>The Museum of Human Ideas</title>\n    <meta name="claude:search" content="A working prototype of a reading app designed as a museum. You enter a grand hall, choose a room from a floor plan, turn from wall to wall past framed paintings, and open one to read short ideas from a classic book. A window beside some ideas shows a related sample news story. Dark, painterly, made for a phone.">',
    ),
);

const library = join(dist, 'library');
mkdirSync(library);
cpSync(join(root, 'catalog.json'), join(library, 'catalog.json'));
rooms.forEach((room, n) => {
  const decks = books.filter((b) => b.category === room).map((b) => [b.id, JSON.parse(readFileSync(join(root, 'decks', `${b.id}.json`), 'utf8'))]);
  writeFileSync(join(library, `decks-${n}.json`), JSON.stringify(Object.fromEntries(decks)));
});
cpSync(join(root, 'art'), join(library, 'art'), { recursive: true });

// Whole books, for the ones the app can open
mkdirSync(join(library, 'books'));
const indexes = {};
for (const { id } of books.filter((b) => b.fullText)) {
  const index = JSON.parse(readFileSync(join(root, 'books/reader', `${id}.json`), 'utf8'));
  indexes[id] = index;
  for (const file of index.files) cpSync(join(root, 'books', file), join(library, 'books', file));
}
writeFileSync(join(library, 'reader.json'), JSON.stringify(indexes));
