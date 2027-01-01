// Run 1 of the freeze test: opens about 40 kinds of screen on the LIVE museum, in every offered language, at phone
// and laptop size, and records what is broken. Writes report-screens.md and exits 1 on any failure.
// Usage: node tools/freeze-test/screen-sweep.mjs [--site https://museum.continuami.com] [--quick]
// --quick: phone size only, English and the first other language.
// It needs Playwright (require('playwright')); CHROME=/path/to/chrome names another browser.

import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require('playwright'); } catch { return require('playwright-core'); } })();
const args = process.argv.slice(2);
const SITE = (args.includes('--site') ? args[args.indexOf('--site') + 1] : 'https://museum.continuami.com').replace(/\/$/, '');
const QUICK = args.includes('--quick');
const root = fileURLToPath(new URL('../../', import.meta.url));

const catalog = await (await fetch(`${SITE}/library/catalog.json`)).json();
const languages = ['en', ...(catalog.languages ?? [])].slice(0, QUICK ? 2 : undefined);
const sizes = QUICK ? [['phone', 412, 915]] : [['phone', 412, 915], ['laptop', 1366, 768]];
const slug = (room) => room.toLowerCase().replace(/[^a-z0-9]+/g, '-');

// English sentences that must not show on a translated screen: the keys of each dictionary whose translation differs.
// Only sentences of three words or more without blanks to fill, so that names and short labels don't count.
const dictionaries = {};
for (const language of languages.filter((l) => l !== 'en')) {
  try {
    const { default: words } = await import(`${root}app/src/i18n/${language}.ts`);
    dictionaries[language] = Object.entries(words)
      .filter(([english, local]) => typeof local === 'string' && local !== english && !/[{}]/.test(english) && english.split(/\s+/).length >= 3)
      .map(([english]) => english);
  } catch (error) {
    dictionaries[language] = [];
    console.log(`Could not read the ${language} words (${error.message}); untranslated text is not checked for it.`);
  }
}

// The screens: every fixed one, every room, and ten books spread over the rooms
const rooms = [...new Set(catalog.books.map((b) => b.category))];
const chosen = [];
for (const room of rooms) chosen.push(catalog.books.find((b) => b.category === room));
for (const book of catalog.books.filter((b) => b.fullText && !chosen.includes(b)).slice(0, 10 - chosen.length)) chosen.push(book);
const talks = (await (await fetch(`${SITE}/library/talks.json`)).json());
const debate = Object.keys(talks.debates ?? {})[0];
const places = [
  ['entrance', ''],
  ...['reception', 'topics', 'plan', 'hall', 'debates', 'wall', 'my-content', 'contribute', 'bring-classic', 'collection', 'what-you-bring', 'what-you-take', 'desk', 'language', 'guide', 'match', 'visitors', 'about', 'closing', 'quiz', 'offer'].map((p) => [p, p]),
  ...rooms.flatMap((room) => ['room', 'works', 'hall'].map((kind) => [`${kind} ${room}`, `${kind}-${slug(room)}`])),
  ...(debate ? [[`debate ${debate}`, `debate-${debate}`]] : []),
];
for (const [i, book] of chosen.entries()) {
  const deck = await (await fetch(`${SITE}/library/decks/${book.id}.json`)).json();
  const card = deck[Math.min(deck.length - 1, 3 + i)];
  places.push([`ideas ${book.id}`, `ideas-${book.id}`], [`idea ${card.id}`, `idea-${card.id}`], [`listen ${card.id}`, `listen-book-${card.id}`], [`talk ${book.id}`, `talk-${book.id}`], [`edition ${book.id}`, `edition-${book.id}`]);
  if (book.fullText) places.push([`read ${book.id}`, `read-${book.id}`], [`passage ${card.id}`, `passage-${card.id}`], [`contents ${book.id}`, `contents-${book.id}`]);
  if (i === 0) places.push([`window ${card.id}`, `window-${card.id}`], [`offer ${card.id}`, `offer-${card.id}`]);
}

const failures = [];
const warnings = [];
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const address = (language, hash) => `${SITE}/${language === 'en' ? '' : `?lang=${language}`}${hash ? `#${hash}` : ''}`;
let loads = 0;

async function visit(context, language, size, [name, hash]) {
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', (error) => problems.push(`error on the page: ${error.message.slice(0, 160)}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) problems.push(`console: ${m.text().slice(0, 160)}`); });
  page.on('response', (r) => { if (r.url().startsWith(SITE) && r.status() >= 400 && !/\/notes|\/contribute/.test(r.url())) problems.push(`${r.status()} for ${r.url().slice(SITE.length)}`); });
  const url = address(language, hash);
  try {
    await page.goto(url, { waitUntil: 'load', timeout: 45000 });
    await page.waitForTimeout(hash ? 3500 : 2500);
    const seen = await page.evaluate(() => {
      const text = document.body.innerText;
      const wide = document.documentElement.scrollWidth > window.innerWidth + 2;
      const brokenImages = [...document.images].filter((img) => img.complete && img.naturalWidth === 0 && img.src).map((img) => img.src.slice(-60));
      const small = [...document.querySelectorAll('[role="button"],button,a')].filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && (r.width < 32 || r.height < 32) && el.innerText.trim() && !/^(Note|Nota)$/.test(el.innerText.trim());
      }).map((el) => el.innerText.trim().slice(0, 30));
      return { text, wide, brokenImages, small };
    });
    loads++;
    if (seen.text.trim().length < 15) problems.push('screen is blank or nearly blank');
    if (hash && hash !== 'entrance' && /^(Come in|Entra|Entrer|Eintreten|Pasa)$/m.test(seen.text) && seen.text.length < 400) problems.push('deep address fell back to the entrance');
    if (seen.wide) problems.push('page scrolls sideways');
    for (const img of seen.brokenImages) problems.push(`picture did not load: …${img}`);
    if (seen.small.length) warnings.push({ where: url, size, what: `small tap targets (under 32 px): ${[...new Set(seen.small)].slice(0, 5).join(' | ')}` });
    for (const english of dictionaries[language] ?? []) if (seen.text.includes(english)) problems.push(`English left on the screen: “${english.slice(0, 80)}”`);
  } catch (error) {
    problems.push(`did not open: ${error.message.split('\n')[0].slice(0, 160)}`);
  }
  for (const what of [...new Set(problems)]) failures.push({ where: url, size, screen: name, what });
  await page.close();
}

// Walks a visitor takes: in through the entrance, the back button, a reload on a deep address, the language kept
async function walks(context, language) {
  const page = await context.newPage();
  const note = (what) => failures.push({ where: address(language, ''), size: 'phone', screen: 'walk', what });
  try {
    await page.goto(address(language, ''), { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    const before = page.url();
    const door = page.getByText(/^(Come in|Entra|Entrar|Entrer|Eintreten|Pase|Pasa)$/).first();
    if (await door.count()) {
      await door.click();
      await page.waitForTimeout(2500);
      if (page.url() === before) note('pressing Come in did not change the address');
      await page.goBack();
      await page.waitForTimeout(2000);
      if (page.url() !== before) note(`the back button after Come in went to ${page.url()}`);
    } else note('no Come in button found on the entrance');
    const deep = address(language, `ideas-${chosen[0].id}`);
    await page.goto(deep, { waitUntil: 'load' });
    await page.waitForTimeout(3000);
    const first = await page.evaluate(() => document.body.innerText.slice(0, 300));
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(3000);
    const again = await page.evaluate(() => document.body.innerText.slice(0, 300));
    if (first !== again) note(`reload on ${deep} showed something else`);
    if (language !== 'en') {
      // A visitor whose browser speaks the language gets it without asking, on the plain address
      const native = await page.context().browser().newContext({ viewport: { width: 412, height: 915 }, locale: language });
      const other = await native.newPage();
      await other.goto(`${SITE}/#desk`, { waitUntil: 'load' });
      await other.waitForTimeout(3000);
      if (/News in the window/.test(await other.evaluate(() => document.body.innerText))) note(`a browser set to ${language} sees the front desk in English`);
      await native.close();
    }
  } catch (error) {
    note(`walk stopped: ${error.message.split('\n')[0].slice(0, 160)}`);
  }
  await page.close();
}

const started = Date.now();
for (const language of languages) {
  for (const [size, width, height] of sizes) {
    const context = await browser.newContext({ viewport: { width, height }, locale: language === 'en' ? 'en-US' : language });
    for (let i = 0; i < places.length; i += 4) await Promise.all(places.slice(i, i + 4).map((place) => visit(context, language, size, place)));
    await context.close();
  }
  const context = await browser.newContext({ viewport: { width: 412, height: 915 } });
  await walks(context, language);
  await context.close();
}
await browser.close();

const minutes = Math.round((Date.now() - started) / 60000);
const byProblem = new Map();
for (const f of failures) {
  const key = f.what.replace(/“.*”/, (m) => m);
  if (!byProblem.has(key)) byProblem.set(key, []);
  byProblem.get(key).push(`${f.size} ${f.where}`);
}
const section = (map) => [...map].map(([what, where]) => `- ${what} (${where.length}×)\n${where.slice(0, 6).map((w) => `  - ${w}`).join('\n')}${where.length > 6 ? `\n  - … and ${where.length - 6} more` : ''}`).join('\n') || '- none';
const warnMap = new Map();
for (const w of warnings) { if (!warnMap.has(w.what)) warnMap.set(w.what, []); warnMap.get(w.what).push(`${w.size} ${w.where}`); }
const report = `# Screen sweep, ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC\n\n${failures.length} failures on ${places.length} screens × ${languages.length} languages × ${sizes.length} sizes (${loads} pages opened, ${minutes} min).\n\n## Failures, grouped\n\n${section(byProblem)}\n\n## Warnings\n\n${section(warnMap)}\n`;
const out = process.env.REPORT_DIR ? `${process.env.REPORT_DIR}/report-screens.md` : 'report-screens.md';
writeFileSync(out, report);
console.log(report.slice(0, 3000));
console.log(`Full report: ${out}`);
process.exit(failures.length ? 1 : 0);
