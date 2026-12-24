// Opens the built website (app/dist) in a real browser and walks a few screens.
// The tests of app/ can all pass while the page itself stays blank; this is the check for that.
// Run `npm run web:host` in app/ first, then `npm test` here.
// It uses the Chrome installed on the machine; CHROME=/path/to/chrome names another one.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const DIST = join(ROOT, 'app', 'dist');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain', '.ttf': 'font/ttf' };

// An idea to visit, taken from the library itself so that the check never names a book that has left
const catalog = JSON.parse(await readFile(join(ROOT, 'catalog.json'), 'utf8'));
const book = catalog.books[0];
const deck = JSON.parse(await readFile(join(ROOT, 'decks', `${book.id}.json`), 'utf8'));
const [card, second] = deck;

const server = createServer(async (request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, 'http://museum').pathname));
  const file = join(DIST, path.endsWith(sep) ? join(path, 'index.html') : path);
  try {
    if (!file.startsWith(DIST)) throw new Error('outside');
    const body = await readFile(file);
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
const home = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' });
const problems = [];
try {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 } });
  // Only the museum's own files: nothing here may depend on another site being up
  await context.route((url) => !url.href.startsWith(home), (route) => route.abort());
  const page = await context.newPage();
  page.on('pageerror', (error) => problems.push(`error on the page: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error' && !/net::ERR_FAILED|Failed to load resource/.test(message.text())) problems.push(`error in the console: ${message.text()}`);
  });
  page.on('response', (response) => {
    if (response.url().startsWith(home) && response.status() >= 400) problems.push(`${response.status()} for ${response.url().slice(home.length - 1)}`);
  });

  const shows = async (where, text) => {
    try {
      await page.getByText(text, { exact: false }).first().waitFor({ state: 'visible', timeout: 20000 });
      console.log(`ok: ${where} shows “${text}”`);
    } catch {
      problems.push(`${where} never showed “${text}”`);
    }
  };

  await page.goto(home);
  await shows('the entrance', 'Come in');
  await page.goto(`${home}#idea-${card.id}`);
  await shows(`the idea ${card.id}`, card.headline);
  await page.goto(`${home}#ideas-${book.id}`);
  await shows(`the list of ideas from ${book.title}`, second.headline);
  await page.goto(`${home}#contribute`);
  await shows('the page for contributors', 'A story for a dark window');
  await page.goto(`${home}#bring-classic`);
  await shows('the form for a classic idea', 'Prepare it with your AI');
  await page.goto(`${home}#desk`);
  await shows('the front desk', 'News in the window');
  await page.goto(`${home}?lang=it#desk`);
  await shows('the front desk in Italian', 'Notizie alla finestra');
} finally {
  await browser.close();
  server.close();
}

for (const problem of problems) console.log('PROBLEM:', problem);
console.log(problems.length ? `${problems.length} problems` : 'The website opens and its screens show.');
process.exit(problems.length ? 1 : 0);
