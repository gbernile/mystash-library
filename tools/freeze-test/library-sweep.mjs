// Run 2 of the freeze test: reads the LIVE museum (not this repo) and checks that every book, translation,
// picture, reader text, talk and outside link is really there. Writes report-library.md and exits 1 on any failure.
// Usage: NODE_USE_ENV_PROXY=1 node tools/freeze-test/library-sweep.mjs [--site https://museum.continuami.com] [--no-outside]
// --no-outside skips the links to other sites (Gutenberg, TED, YouTube...), which take most of the time.

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const SITE = (args.includes('--site') ? args[args.indexOf('--site') + 1] : 'https://museum.continuami.com').replace(/\/$/, '');
const OUTSIDE = !args.includes('--no-outside');
const LIB = `${SITE}/library`;
const failures = [];
const warnings = [];
const notes = [];
const fail = (what, where) => failures.push({ what, where });
const warn = (what, where) => warnings.push({ what, where });

// A small pool, so neither the museum nor any outside site gets more than a few requests at a time
function pool(size) {
  let active = 0;
  const queue = [];
  const next = () => {
    if (active >= size || !queue.length) return;
    active++;
    const { job, done } = queue.shift();
    job().then(done.resolve, done.reject).finally(() => { active--; next(); });
  };
  return (job) => new Promise((resolve, reject) => { queue.push({ job, done: { resolve, reject } }); next(); });
}
const museum = pool(8);
const hosts = new Map();
const outside = (url, job) => {
  const host = new URL(url).host;
  if (!hosts.has(host)) hosts.set(host, pool(2));
  return hosts.get(host)(job);
};

async function get(url, { tries = 3, method = 'GET' } = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { method, redirect: 'follow', headers: { 'user-agent': 'museum-freeze-test' } });
      if (response.status >= 500 && attempt < tries) throw new Error(`status ${response.status}`);
      return response;
    } catch (error) {
      if (attempt >= tries) return { ok: false, status: 0, error: error.cause?.code ?? error.message };
      await new Promise((wait) => setTimeout(wait, 1000 * attempt));
    }
  }
}
const json = (path) => museum(async () => {
  const response = await get(`${LIB}/${path}`);
  if (!response.ok) return { error: `${response.status || response.error}` };
  try { return { data: await response.json() }; } catch { return { error: 'not JSON' }; }
});
const exists = (url, type) => museum(async () => {
  const response = await get(url, { method: 'HEAD' });
  if (!response.ok) return `${response.status || response.error}`;
  const got = response.headers.get('content-type') ?? '';
  return type && !got.startsWith(type) ? `served as ${got || 'nothing'}` : null;
});
const blank = (text) => typeof text !== 'string' || !text.trim();

// --- The catalogue -----------------------------------------------------------------------------------------
const root = fileURLToPath(new URL('../../', import.meta.url));
const { readFileSync } = await import('node:fs');
const repoCatalog = JSON.parse(readFileSync(`${root}catalog.json`, 'utf8'));
const { data: catalog, error } = await json('catalog.json');
if (!catalog) {
  console.log(`The live catalogue did not load (${error}).`);
  process.exit(1);
}
const books = catalog.books;
const languages = catalog.languages ?? [];
notes.push(`Site: ${SITE}. Live catalogue: ${books.length} books, languages besides English: ${languages.join(', ') || 'none'}.`);
if (books.length !== repoCatalog.books.length) warn(`live catalogue has ${books.length} books, main has ${repoCatalog.books.length} (a change not yet published?)`, 'catalog.json');

// --- English decks -------------------------------------------------------------------------------------------
const decks = new Map();
const longest = { en: [0, 0] };
await Promise.all(books.map(async (book) => {
  const { data: deck, error } = await json(`decks/${book.id}.json`);
  if (!deck) return fail(`English deck did not load (${error})`, `decks/${book.id}.json`);
  decks.set(book.id, deck);
  if (deck.length !== book.cardCount) fail(`${deck.length} ideas, catalogue says ${book.cardCount}`, book.id);
  const seen = new Set();
  for (const card of deck) {
    if (seen.has(card.id)) fail('idea number used twice', card.id);
    seen.add(card.id);
    for (const field of ['headline', 'insight', 'takeaway', 'sourceQuote', 'sourceCitation']) if (blank(card[field])) fail(`no ${field}`, card.id);
    const quiz = card.quiz;
    if (!quiz || blank(quiz.question) || !Array.isArray(quiz.options) || quiz.options.length < 2 || quiz.options.some(blank)) fail('quiz incomplete', card.id);
    else if (!(quiz.answerIndex >= 0 && quiz.answerIndex < quiz.options.length)) fail('quiz answer points at no option', card.id);
    else countLongest('en', quiz.options, quiz.answerIndex);
  }
}));
function countLongest(language, options, answer) {
  const lengths = options.map((option) => option.length);
  longest[language] ??= [0, 0];
  longest[language][1]++;
  if (lengths[answer] === Math.max(...lengths) && lengths.filter((n) => n === lengths[answer]).length === 1) longest[language][0]++;
}

// --- Translations --------------------------------------------------------------------------------------------
const translatedCount = {};
for (const language of languages) {
  const { data: index, error } = await json(`decks/${language}/index.json`);
  if (!index) { fail(`list of translated books did not load (${error})`, `decks/${language}/index.json`); continue; }
  const listed = Object.keys(index.books ?? {});
  translatedCount[language] = listed.length;
  const missing = books.filter((book) => !index.books[book.id]);
  if (missing.length) fail(`${missing.length} books not translated: ${missing.slice(0, 8).map((b) => b.id).join(', ')}${missing.length > 8 ? '…' : ''}`, `decks/${language}/index.json`);
  const { data: hall, error: hallError } = await json(`talks/${language}.json`);
  if (!hall) fail(`lecture hall words did not load (${hallError})`, `talks/${language}.json`);
  else if (!Object.keys(hall).length) warn('lecture hall words are empty', `talks/${language}.json`);
  let sameAsEnglish = 0;
  await Promise.all(listed.map(async (id) => {
    const { data: file, error } = await json(`decks/${language}/${id}.json`);
    if (!file) return fail(`translation did not load (${error})`, `decks/${language}/${id}.json`);
    const deck = decks.get(id) ?? [];
    for (const card of deck) {
      const t = file.cards?.[card.id];
      if (!t) { fail('idea not translated', `${language}: ${card.id}`); continue; }
      for (const field of ['headline', 'insight', 'takeaway', 'question']) if (blank(t[field])) fail(`no ${field}`, `${language}: ${card.id}`);
      if (!Array.isArray(t.options) || t.options.length !== card.quiz?.options?.length || t.options.some(blank)) fail('quiz options differ from English', `${language}: ${card.id}`);
      else countLongest(language, t.options, card.quiz.answerIndex);
      if (t.headline && t.headline === card.headline) sameAsEnglish++;
    }
    for (const extra of Object.keys(file.cards ?? {})) if (!deck.some((card) => card.id === extra)) warn('translation of an idea that no longer exists', `${language}: ${extra}`);
  }));
  if (sameAsEnglish) warn(`${sameAsEnglish} headlines identical to the English`, language);
}

// --- Pictures and whole books --------------------------------------------------------------------------------
await Promise.all(books.flatMap((book) => ['', '-s'].map(async (size) => {
  const problem = await exists(`${LIB}/art/${book.id}${size}.jpg`, 'image/');
  if (problem) fail(`picture missing (${problem})`, `art/${book.id}${size}.jpg`);
})));
const readerFiles = new Set();
await Promise.all(books.filter((book) => book.fullText).map(async (book) => {
  const { data: index, error } = await json(`books/reader/${book.id}.json`);
  if (!index) return fail(`reader index did not load (${error})`, `books/reader/${book.id}.json`);
  for (const file of index.files ?? []) readerFiles.add(file);
  const deck = decks.get(book.id) ?? [];
  const unplaced = deck.filter((card) => !(card.id in (index.places ?? {})));
  if (unplaced.length) warn(`${unplaced.length} ideas have no place in the book text (Read opens at the start)`, book.id);
  for (const [id, line] of Object.entries(index.places ?? {})) if (!(line >= 0 && line <= index.lines)) fail(`place ${line} is outside the book (${index.lines} lines)`, `${book.id}: ${id}`);
}));
await Promise.all([...readerFiles].map(async (file) => {
  const problem = await exists(`${LIB}/books/${file}`);
  if (problem) fail(`book text missing (${problem})`, `books/${file}`);
}));
notes.push(`Whole books: ${books.filter((b) => b.fullText).length} readable, ${readerFiles.size} text files.`);

// --- Lecture hall --------------------------------------------------------------------------------------------
const { data: hall } = await json('talks.json');
const talks = hall?.talks ?? {};
const debates = hall?.debates ?? {};
for (const book of books) if (!talks[book.id]) fail('no talk in the lecture hall', book.id);
for (const [id, debate] of Object.entries(debates)) for (const idea of debate.ideas ?? []) {
  const book = idea.replace(/-\d+$/, '');
  if (!decks.get(book)?.some((card) => card.id === idea)) fail(`debate points at a missing idea ${idea}`, `debate ${id}`);
}
for (const [id, talk] of Object.entries(talks)) if (talk.idea && !decks.get(id)?.some((card) => card.id === `${id}-${String(talk.idea).padStart(3, '0')}`)) fail(`talk points at idea ${talk.idea}, which doesn't exist`, `talk ${id}`);

// --- Outside links -------------------------------------------------------------------------------------------
const linkProblems = [];
if (OUTSIDE) {
  const film = async (where, item) => {
    const url = item.ted ? `https://www.ted.com/talks/${item.ted}` : `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${item.youtube}`)}`;
    const response = await outside(url, () => get(url));
    if (!response.ok) linkProblems.push({ what: `${item.ted ? 'TED page' : 'YouTube video'} answers ${response.status || response.error}`, where, url: item.ted ? url : `https://www.youtube.com/watch?v=${item.youtube}` });
  };
  const pages = new Map();
  for (const book of books) {
    if (book.bookUrl) pages.set(book.bookUrl.split('#')[0], `${book.id} (whole book link)`);
    for (const card of decks.get(book.id) ?? []) if (card.sourceUrl && !pages.has(card.sourceUrl.split('#')[0])) pages.set(card.sourceUrl.split('#')[0], card.id);
  }
  await Promise.all([
    ...Object.entries(talks).map(([id, talk]) => film(`talk ${id}`, talk)),
    ...Object.entries(debates).map(([id, debate]) => film(`debate ${id}`, debate)),
    ...[...pages].map(async ([url, where]) => {
      let response = await outside(url, () => get(url, { method: 'HEAD' }));
      if (!response.ok && response.status !== 404) response = await outside(url, () => get(url));
      if (!response.ok) linkProblems.push({ what: `source page answers ${response.status || response.error}`, where, url });
    }),
  ]);
  notes.push(`Outside links checked: ${Object.keys(talks).length} talks, ${Object.keys(debates).length} debates, ${pages.size} source pages.`);
  // 429 = the site refuses automated checks for now; that says nothing about the link itself
  for (const problem of linkProblems) (/ 429$/.test(problem.what) ? warn : fail)(`${problem.what}${/ 429$/.test(problem.what) ? ' (site refused an automated check; open it by hand)' : ''}`, `${problem.where} ${problem.url}`);
} else notes.push('Outside links were not checked (--no-outside).');

// --- Report --------------------------------------------------------------------------------------------------
const fairness = Object.entries(longest).map(([language, [hits, all]]) => `${language} ${all ? Math.round((100 * hits) / all) : 0}% of ${all}`).join(', ');
notes.push(`Quiz fairness, share of questions where the right answer is the single longest option (a third would be fair): ${fairness}.`);
notes.push(`Translated books: ${Object.entries(translatedCount).map(([l, n]) => `${l} ${n}`).join(', ') || 'none'}.`);
const list = (items) => items.map(({ what, where }) => `- ${where}: ${what}`).join('\n') || '- none';
const report = `# Library sweep, ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC\n\n${failures.length} failures, ${warnings.length} warnings.\n\n${notes.map((n) => `- ${n}`).join('\n')}\n\n## Failures\n\n${list(failures)}\n\n## Warnings\n\n${list(warnings)}\n`;
const out = process.env.REPORT_DIR ? `${process.env.REPORT_DIR}/report-library.md` : 'report-library.md';
writeFileSync(out, report);
console.log(report.split('\n').slice(0, 12).join('\n'));
console.log(`Full report: ${out}`);
process.exit(failures.length ? 1 : 0);
