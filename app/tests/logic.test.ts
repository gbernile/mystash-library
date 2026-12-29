import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';

import { bestVoice, partsOf, placeOf, scriptFor, sentences } from '../src/audio/script.ts';
import { nextSpeed, rateFor } from '../src/audio/speed.ts';
import { debatesIn, ideaOf, pageOfFilm, playerOf, talksIn } from '../src/content/talks.ts';
import { decoded, publicPage } from '../hosting/article.mjs';
import { given, mayNeedHelp } from '../src/matcher/given.ts';
import { DEPTH, passagesOf } from '../../match/meaning.mjs';
import { deckOf, versionOf } from '../../match/prepare.mjs';
import { inSections } from '../src/content/sections.ts';
import { isSensitive, storiesFor } from '../src/matcher/match.ts';
import type { Book, Card, Catalog } from '../src/content/types.ts';
import { AI_APPS, deskMessageFor, deskNewsOpener, linkInto, messageFor, MUSEUM_NEWS_OPENER, NEWS_OPENER, openersFor } from '../src/guide/question.ts';
import { answerContribute, cleanIdea, ROOMS } from '../hosting/contribute.mjs';
import { answerNotes, cleanNotes } from '../hosting/notes.mjs';
import { contributionsIn, withStories } from '../src/content/contributions.ts';
import { BLANK, classicMessage, LONGEST, missing, missingOffer, newCodes, readAnswer, ROOM_NAMES, samePassage, standing, type Classic } from '../src/contribute/draft.ts';
import { asText, deliver, screenName, withSpeech, type Note } from '../src/notes/outbox.ts';
import { hashFor, placeFor } from '../src/navigation/hash.ts';
import { curly } from '../src/content/typography.ts';
import { walkState, withWalk } from '../src/navigation/walkState.ts';
import { streakFrom } from '../src/progress/days.ts';
import { EMPTY, join, parseSaved } from '../src/progress/saved.ts';
import { blocksIn, blocksOf, licenceOf, noticeOf, openText, pageOf, runsOf, type Block, type BookIndex } from '../src/reader/text.ts';
import { nextHour, planReminders } from '../src/reminder/plan.ts';
import { parseNews } from '../src/sources/news.ts';
import { chooseBooks, chooseCard, chooseSpares } from '../src/today/chooseTour.ts';

const story = (title: string) => ({ title });

test('sensitive stories are never used, and look-alike words are fine', () => {
  for (const title of ['Three killed in crash', 'War enters second year', 'Deaths rise after floods', 'Town mourns its mayor']) {
    assert.ok(isSensitive(story(title)), title);
  }
  for (const title of ['Warm weather wins award', 'Executives miss a deadline', 'A new diet for software']) {
    assert.equal(isSensitive(story(title)), false, title);
  }
});

test('words added in the catalogue also keep a story out', () => {
  assert.equal(isSensitive(story('A quarrel over statues')), false);
  assert.ok(isSensitive(story('A quarrel over statues'), ['quarrel']));
});

const list = (over = {}) =>
  JSON.stringify({ updatedAt: '2026-12-22T06:00:00Z', stories: [{ id: 'a', title: 'A', source: 'Test', url: 'https://a.test/' }, { id: 'b', title: 'B', source: 'Test', url: 'https://b.test/' }], matches: { 'x-001': ['b', 'gone', 'a'] }, ...over });
const now = Date.parse('2026-12-22T12:00:00Z');

test('published pairs are followed in order, and only for cards that allow it', () => {
  const news = parseNews(list(), now)!;
  const idea = (id: string, echoEnabled: unknown = true) => ({ id, echoEnabled });
  assert.deepEqual(storiesFor(idea('x-001'), news).map((s) => s.id), ['b', 'a']);
  for (const flag of [false, null, 'true', 1]) assert.deepEqual(storiesFor(idea('x-001', flag), news), []);
  assert.deepEqual(storiesFor({ id: 'x-001' }, news), []);
  assert.deepEqual(storiesFor(idea('x-002'), news), []);
  assert.deepEqual(storiesFor(idea('constructor'), news), []);
});

test('a damaged or old list closes the window, and unsafe links are dropped', () => {
  assert.equal(parseNews('', now), null);
  assert.equal(parseNews('[]', now), null);
  assert.equal(parseNews(list(), now + 4 * 24 * 60 * 60 * 1000), null);
  const unsafe = parseNews(list({ stories: [{ id: 'a', title: 'A', source: 'Test', url: 'javascript:alert(1)' }] }), now);
  assert.deepEqual(unsafe?.stories, []);
});

test('the audio guide reads a card in sentences and leaves nothing out', () => {
  const card = {
    headline: 'Trust takes time',
    insight: 'J. S. Mill disagreed. “Why?” he asked. Dr. Bain knew.',
    takeaway: 'Wait a day.',
    sourceQuote: 'Be patient. Be kind.',
    deepDive: 'First part.\n\nSecond part. The end.',
  };
  const book = { author: 'John Stuart Mill', shortTitle: 'On Liberty' };
  const short = ['Trust takes time.', 'John Stuart Mill, On Liberty.', 'J. S. Mill disagreed.', '“Why?” he asked.', 'Dr. Bain knew.', 'Wait a day.'];
  assert.deepEqual(scriptFor(card, book, false), short);
  assert.deepEqual(scriptFor(card, book, true), [...short, 'From the book: “Be patient.', 'Be kind.”', 'First part.', 'Second part.', 'The end.']);
  const text = 'One thing. Another, at 3.5 percent! Is that all? Yes.';
  assert.equal(sentences(text).join(' '), text);

  // The card on screen marks the same line that the voice is at
  const said = scriptFor(card, book, true);
  const lines = partsOf(card).flatMap((part) => part.lines);
  assert.equal(lines.length + 2, said.length);
  for (const line of lines) assert.ok(said[line.at]?.endsWith(line.text));
  assert.equal(placeOf(card, 0), null);
  assert.deepEqual(placeOf(card, 2), { part: 'insight', share: 0 });
  assert.deepEqual(placeOf(card, 5), { part: 'takeaway', share: 0 });
  assert.ok(placeOf(card, 4)!.share > placeOf(card, 3)!.share);
});

test('every idea can be read aloud in short pieces, word for word', () => {
  const words = (text: string) => text.split(/\s+/).filter(Boolean).join(' ');
  for (const { id } of catalog.books) {
    for (const card of JSON.parse(readFileSync(new URL(`../../decks/${id}.json`, import.meta.url), 'utf8')) as Card[]) {
      const lines = partsOf(card).flatMap((part) => part.lines.map((line) => line.text));
      assert.equal(lines.join(' '), words(`${card.insight} ${card.takeaway} “${card.sourceQuote}” ${card.deepDive}`), card.id);
      assert.ok(lines.every((line) => line.length <= 260), card.id);
    }
  }
});

test('the audio guide picks an English voice, and only when one stands out', () => {
  const voice = (name: string, language: string, quality = 'Default') => ({ identifier: name, name, language, quality });
  assert.equal(bestVoice([voice('Elsa', 'it-IT', 'Enhanced'), voice('Sam', 'en-US'), voice('Kate', 'en-GB', 'Enhanced')])?.name, 'Kate');
  assert.equal(bestVoice([voice('Elsa', 'it-IT', 'Enhanced'), voice('Sam', 'en-US')]), undefined);
});

test('the speeds go round, and Windows voices really read faster', () => {
  assert.deepEqual([1, 1.25, 1.5].map(nextSpeed), [1.25, 1.5, 1]);
  assert.equal(rateFor(1.25, false), 1.25);
  // What Chrome does with a rate, and what a Windows voice does with the result
  const heard = (rate: number) => 3 ** (Math.trunc(10 * Math.log10(rate)) / 10);
  assert.equal(heard(1.25), 1);
  for (const speed of [1, 1.25, 1.5]) assert.ok(Math.abs(heard(rateFor(speed, true)) - speed) < 0.06, String(speed));
});

test('links from outside keep opening the museum in the same places', () => {
  // The plugin for AI apps builds these addresses itself
  const rooms = ['Philosophy'];
  assert.deepEqual(placeFor('#idea-walden-001', rooms), { name: 'Idea', params: { id: 'walden-001', walk: 'book' } });
  assert.deepEqual(placeFor('#ideas-walden', rooms), { name: 'Ideas', params: { bookId: 'walden' } });
  assert.deepEqual(placeFor('#room-philosophy', rooms), { name: 'Room', params: { room: 'Philosophy' } });
});

test('a question for an AI app carries the idea, its original words and the story', () => {
  const idea = { headline: 'H1', insight: 'I1', takeaway: 'T1', sourceQuote: 'Q1', sourceCitation: 'C1' } as Card;
  const book = { title: 'Walden', author: 'Thoreau' } as Book;
  const plain = messageFor(' Why? ', { card: idea, book });
  assert.ok(plain.startsWith('Why?\n\n'));
  for (const part of ['Walden', 'Thoreau', 'H1', 'I1', 'T1', '“Q1”', 'C1']) assert.ok(plain.includes(part), part);
  assert.ok(!/news|undefined|museum/.test(plain));
  assert.ok(messageFor('Why?', { card: { ...idea, id: 'walden-001' }, book, webUrl: 'https://example.com/museum/' }).includes('https://example.com/museum/#idea-walden-001'));
  const real = messageFor('Why?', { card: idea, book, story: { title: 'S1', source: 'BBC', url: 'https://example.com/1' } });
  for (const part of ['Recent news story:', 'S1', 'BBC', 'https://example.com/1']) assert.ok(real.includes(part), part);

  // Looking for a story leaves the one in view out, and asks for a real one
  const search = messageFor(NEWS_OPENER, { card: idea, book, story: { title: 'S1', source: 'BBC', url: 'https://example.com/1' } });
  assert.match(search, /Search the web for a real story/);
  assert.match(search, /don’t invent a story/);
  assert.ok(!search.includes('S1') && !real.includes('Search the web'));
});

test('the guide differs with and without the museum plugin', () => {
  const card = { id: 'walden-001', headline: 'H1', insight: 'I1', takeaway: 'T1', sourceQuote: 'Q1', sourceCitation: 'C1' } as Card;
  const book = { title: 'Walden', author: 'Thoreau' } as Book;
  const ask = (plugin: boolean, question = 'Why?') => messageFor(question, { card, book, webUrl: 'https://example.com', plugin });
  assert.match(ask(false), /use only that link/);
  assert.doesNotMatch(ask(false), /plugin/);
  assert.match(ask(true), /ID there is walden-001/);
  assert.match(ask(true), /Link every idea and room/);
  assert.doesNotMatch(ask(true), /use only that link/);
  assert.match(ask(true, MUSEUM_NEWS_OPENER), /Search the web for a real story/);

  const openers = (atWindow: boolean, story: boolean, plugin: boolean) => openersFor({ atWindow, story, plugin });
  assert.ok(openers(false, false, true).every((one) => !openers(false, false, false).includes(one)));
  assert.deepEqual(openers(true, false, false), [NEWS_OPENER]);
  assert.deepEqual(openers(true, false, true), [NEWS_OPENER, MUSEUM_NEWS_OPENER]);
});

const catalog = JSON.parse(readFileSync(new URL('../../catalog.json', import.meta.url), 'utf8'));

test('today has three books from three rooms, the same for the whole day', () => {
  for (let day = 1; day <= 28; day++) {
    const key = `2027-02-${String(day).padStart(2, '0')}`;
    const books = chooseBooks(catalog.books, new Map(), key);
    assert.equal(new Set(books.map((b) => b.category)).size, 3);
    assert.deepEqual(chooseBooks(catalog.books, new Map(), key), books);
  }
});

test('spare books for the third work never repeat a book or a room of the first two', () => {
  for (const day of ['2027-02-01', '2027-02-02', '2027-02-03']) {
    const chosen = chooseBooks(catalog.books, new Map(), day);
    const spares = chooseSpares(catalog.books, new Map(), day);
    assert.equal(spares.length, 12);
    for (const spare of spares) {
      assert.ok(!chosen.includes(spare));
      assert.ok(![chosen[0]!.category, chosen[1]!.category].includes(spare.category));
    }
  }
});

test('finished books are skipped', () => {
  const [first] = chooseBooks(catalog.books, new Map(), '2027-01-01');
  const next = chooseBooks(catalog.books, new Map([[first!.id, first!.cardCount]]), '2027-01-01');
  assert.ok(!next.some((b) => b.id === first!.id));
});

test('today prefers unread ideas, and among those one with a story', () => {
  const cards = ['a', 'b', 'c'].map((id) => ({ id })) as never[];
  const day = '2027-01-01';
  assert.equal(chooseCard(cards, new Set(['a', 'c']), () => false, day)?.id, 'b');
  for (const id of ['b', 'c']) assert.equal(chooseCard(cards, new Set(['a']), (c) => c.id === id, day)?.id, id);
  assert.ok(chooseCard(cards, new Set(['a', 'b', 'c']), () => false, day));
});

test('streaks survive until the end of the next day', () => {
  const now = new Date(2026, 11, 22, 9);
  assert.equal(streakFrom(['2026-12-20', '2026-12-21', '2026-12-22'], now), 3);
  assert.equal(streakFrom(['2026-12-20', '2026-12-21'], now), 2);
  assert.equal(streakFrom(['2026-12-20'], now), 0);
});

test('web addresses lead back to the same place', () => {
  const rooms = ['Philosophy', 'Science'];
  for (const place of [
    { name: 'Room', params: { room: 'Science' } },
    { name: 'Idea', params: { id: 'walden-001', walk: 'book' } },
    { name: 'Window', params: { id: 'art-of-war-012' } },
    { name: 'Listen', params: { id: 'book-of-tea-001', walk: 'book' } },
    { name: 'Read', params: { bookId: 'walden' } },
    { name: 'Read', params: { bookId: 'walden', card: 'walden-001' } },
    { name: 'Contents', params: { bookId: 'walden' } },
    { name: 'Plan', params: undefined },
    { name: 'Reception', params: undefined },
    { name: 'Topics', params: undefined },
    { name: 'Desk', params: undefined },
  ]) {
    assert.deepEqual(placeFor(`#${hashFor(place)}`, rooms), place);
  }
  assert.equal(placeFor('#nonsense', rooms).name, 'Entrance');
});

test('every room is hung part by part, in the order the catalogue gives', () => {
  const sorted = inSections(catalog);
  assert.equal(sorted.length, catalog.books.length);
  for (const [room, parts] of Object.entries(catalog.sections as Record<string, string[]>)) {
    const hung = sorted.filter((b) => b.category === room).map((b) => b.section);
    // Changing part exactly once per part means none is split up
    assert.deepEqual(hung.filter((part, i) => part !== hung[i - 1]), parts, room);
  }
});

test('a book without a part still hangs in its room, after the others', () => {
  const books = [{ id: 'x', category: 'History' }, ...catalog.books.filter((b: { category: string }) => b.category === 'History')];
  assert.equal(inSections({ books, sections: catalog.sections } as never).at(-1)?.id, 'x');
});

test('every book in the catalogue has a picture and its cards belong to it', () => {
  const art = JSON.parse(readFileSync(new URL('../../art/art.json', import.meta.url), 'utf8'));
  for (const book of catalog.books) {
    assert.ok(art.works[book.id], book.id);
    const deck = JSON.parse(readFileSync(new URL(`../../decks/${book.id}.json`, import.meta.url), 'utf8'));
    assert.equal(deck.length, book.cardCount, book.id);
    assert.ok(deck.every((c: { id: string }) => c.id.replace(/-\d+$/, '') === book.id), book.id);
  }
});

test('the catalogue knows the current version of every deck, and the app carries that catalogue', () => {
  for (const book of catalog.books) {
    const deck = readFileSync(new URL(`../../decks/${book.id}.json`, import.meta.url));
    assert.equal(book.deckVersion, createHash('sha256').update(deck).digest('hex').slice(0, 8), `${book.id}: run npm run snapshot`);
  }
  assert.deepEqual(JSON.parse(readFileSync(new URL('../src/content/bundled/catalog.json', import.meta.url), 'utf8')), catalog);
});

test('daily reminders name the books on show that day, and leave out days already visited', () => {
  // The app gives each book its short title as it loads the catalogue
  const books = catalog.books.map((b: { title: string }) => ({ ...b, shortTitle: b.title }));
  const none = new Map<string, number>();
  const now = new Date(2026, 11, 22, 8);
  assert.deepEqual(planReminders({ books, readPerBook: none, days: [], hour: null, now }), []);
  const plan = planReminders({ books, readPerBook: none, days: [], hour: 9, now });
  assert.equal(plan.length, 31);
  assert.equal(new Set(plan.map((r) => r.at.toDateString())).size, 31);
  assert.ok(plan.every((r) => r.at.getHours() === 9));
  const [first] = chooseBooks(books, none, '2026-12-22');
  assert.ok(plan[0]!.body.startsWith(first!.shortTitle));
  // Already visited today, or the hour has gone by: the first one is tomorrow's
  assert.equal(planReminders({ books, readPerBook: none, days: ['2026-12-22'], hour: 9, now })[0]!.at.getDate(), 23);
  assert.equal(planReminders({ books, readPerBook: none, days: [], hour: 9, now: new Date(2026, 11, 22, 10) })[0]!.at.getDate(), 23);
});

test('the reminder setting goes round its hours and back to off', () => {
  assert.deepEqual([null, 9, 13, 19].map(nextHour), [9, 13, 19, null]);
});

test('a page of a book keeps verse, tables and italics, and drops what only print needs', () => {
  const lines = ['CHAPTER I', '', 'It is a truth', 'known to _all_ of us, and to every one of our kind neighbours.', '', '    Hail to thee,', '      blithe spirit!', '', '[Illustration: A lark]', '', '* * * * *', '', 'One      2', 'Two      3', '', '[Pg 12]', 'The end.'];
  const blocks = blocksIn(lines, 2, lines.length);
  assert.deepEqual(blocks.map((b) => b.kind), ['prose', 'verse', 'break', 'table', 'prose']);
  assert.equal(blocks[0]!.text, 'It is a truth known to _all_ of us, and to every one of our kind neighbours.');
  assert.equal(blocks[1]!.text, 'Hail to thee,\n\u2003blithe spirit!');
  assert.equal(blocks[4]!.text, 'The end.');
  assert.deepEqual(runsOf('to _all_ of us').map((r) => [r.text, r.italic]), [['to ', false], ['all', true], [' of us', false]]);
});

test('every book opens at the passage of every idea, and shows its licence', () => {
  const root = new URL('../../', import.meta.url);
  const words = (text: string) => text.normalize('NFKD').replace(/[\u0300-\u036f’'‘_]/g, '').toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const books = JSON.parse(readFileSync(new URL('catalog.json', root), 'utf8')).books.filter((b: { fullText?: boolean }) => b.fullText);
  assert.ok(books.length > 100);
  for (const { id } of books) {
    const index = JSON.parse(readFileSync(new URL(`books/reader/${id}.json`, root), 'utf8')) as BookIndex;
    const text = openText(index, index.files.map((file) => readFileSync(new URL(`books/${file}`, root), 'utf8')));
    assert.ok(text, id);
    const { pages } = text;
    pages.forEach((page, i) => assert.ok(page.to > page.from && (!i || page.from >= pages[i - 1]!.to), `${id} page ${i}`));
    for (const card of JSON.parse(readFileSync(new URL(`decks/${id}.json`, root), 'utf8'))) {
      const line = index.places[card.id]!;
      const page = pages[pageOf(pages, line)]!;
      const blocks: Block[] = blocksOf(text, page, line);
      const n = blocks.findIndex((b) => b.from <= line && b.to > line);
      assert.ok(n >= 0, `${card.id} is not on its page`);
      const quote = new Set(words(card.sourceQuote));
      const shared = (b?: Block) => words(b?.text ?? '').filter((w) => quote.has(w)).length;
      // A quote can start on the last two words of a line of verse, so the next line counts too
      assert.ok(shared(blocks[n]) >= 2 && shared(blocks[n]) + shared(blocks[n + 1]) >= 3, `${card.id} opens at another passage`);
    }
    if (index.edition === 'Public domain') continue;
    const licence = licenceOf(text).map((b) => b.text).join(' ');
    assert.equal(!!noticeOf(text), index.edition === 'Project Gutenberg', id);
    assert.match(licence, index.edition === 'Project Gutenberg' ? /for the use of anyone anywhere.*START: FULL LICENSE/is : /Uncopyright/, id);
  }
});

const note = (id: string, text = 'Nice'): Note => ({ id, written: '2026-12-22T10:00:00Z', screen: 'Reception', place: 'reception', face: 'love', text });

test('a note is kept until the museum clearly says it arrived', async (t) => {
  const waiting = Array.from({ length: 45 }, (_, i) => note(`n${i}`));
  const answers = [Response.json({ ok: true }), new Response('<html>'), Response.json({ ok: true })];
  const sizes: number[] = [];
  t.mock.method(globalThis, 'fetch', async (_url: string, init: { body: string }) => {
    sizes.push(JSON.parse(init.body).notes.length);
    return answers[sizes.length - 1]!;
  });
  const left = await deliver({ who: '', waiting }, '/notes', 'Test');
  assert.deepEqual([left.length, left[0]!.id], [25, 'n20']);
  assert.deepEqual(sizes, [20, 20]);
});

test('a note names its screen in words', () => {
  const titleOf = (id: string) => (id === 'walden' ? 'Walden' : undefined);
  assert.equal(screenName({ name: 'Idea', params: { id: 'walden-003', walk: 'book' } }, titleOf), 'Idea: Walden');
  assert.equal(screenName({ name: 'Room', params: { room: 'History' } }, titleOf), 'Room: History');
  assert.equal(screenName({ name: 'Desk' }, titleOf), 'Settings');
  assert.equal(asText({ who: 'Ann', waiting: [note('a')] }), 'Reception (#reception)\nI love it\nNice\nFrom Ann');
});

test('only the promised fields of a note are kept, and only with the key can they be read', async () => {
  const sent = { who: 'Ann', device: 'Test', ip: '1.2.3.4', notes: [{ ...note('a', 'x'.repeat(9000)), ip: '1.2.3.4' }, { id: 'empty' }, null] };
  const [kept, ...rest] = cleanNotes(sent);
  assert.equal(rest.length, 0);
  assert.deepEqual(Object.keys(kept!).sort(), ['device', 'face', 'id', 'place', 'screen', 'text', 'who', 'written']);
  assert.equal(kept!.text.length, 3000);

  const box = { add: () => true, list: () => ['secret'], remove: () => 1 };
  const origin = 'https://museum.test';
  const ask = async (init?: RequestInit) => (await answerNotes(new Request('https://museum.test/notes', init), box)).status;
  assert.equal(await ask({ method: 'POST', body: JSON.stringify(sent), headers: { origin } }), 200);
  assert.equal(await ask({ method: 'POST', body: JSON.stringify(sent) }), 403);
  assert.equal(await ask({ method: 'POST', body: JSON.stringify(sent), headers: { origin: 'https://elsewhere.test' } }), 403);
  assert.equal(await ask(), 401);
  assert.equal(await ask({ headers: { authorization: 'Bearer guess' } }), 401);
  assert.equal(await ask({ method: 'DELETE' }), 401);
});

test('spoken words follow what is already written', () => {
  assert.equal(withSpeech('', ['I like', ' the rooms']), 'I like the rooms');
  assert.equal(withSpeech('First. ', [' then this']), 'First. then this');
  assert.equal(withSpeech('Kept', []), 'Kept');
  assert.equal(withSpeech('', ['x'.repeat(5000)]).length, 3000);
});

test('at the front desk the day’s ideas go with a question, unless the AI has the plugin', () => {
  const idea = (id: string, headline: string) => ({
    card: { id, headline, insight: 'I', takeaway: 'T', sourceQuote: `Q-${id}`, sourceCitation: 'C' } as Card,
    book: { title: `Book ${id}`, author: 'A' } as Book,
  });
  const ideas = [idea('walden-001', 'H1'), idea('iliad-002', 'H2')];
  const plain = deskMessageFor('Why?', { ideas, webUrl: 'https://example.com', plugin: false });
  for (const part of ['H1', 'H2', '“Q-iliad-002”', 'https://example.com/#idea-walden-001', 'only its link above']) assert.ok(plain.includes(part), part);
  assert.doesNotMatch(plain, /plugin|Search the web|undefined/);

  const whole = deskMessageFor('Why?', { ideas, webUrl: 'https://example.com', plugin: true });
  assert.match(whole, /plugin or connector/);
  assert.ok(!whole.includes('H1'));
  for (const plugin of [true, false]) {
    assert.match(deskMessageFor(deskNewsOpener(plugin), { ideas, plugin, news: true }), /Search the web for a real story.*don’t invent a story/);
  }
});

test('an address names the idea, and only this browser remembers the walk', () => {
  const today = { name: 'Idea' as const, params: { id: 'walden-001', walk: 'today' as const } };
  assert.equal(hashFor(today), 'idea-walden-001');
  const opened = placeFor('#idea-walden-001', []);
  assert.deepEqual(withWalk(opened, walkState(today)), today);
  // Someone else's browser remembers nothing
  for (const state of [null, undefined, {}, { walk: 'nonsense' }]) assert.deepEqual(withWalk(opened, state), opened);
  assert.deepEqual(withWalk(placeFor('#plan', []), { walk: 'today' }), placeFor('#plan', []));
});

test('straight quotes turn curly the right way round', () => {
  for (const [straight, right] of [
    [`"Why?" he asked. "It isn't."`, '“Why?” he asked. “It isn’t.”'],
    [`the 'inner' life, and men's`, 'the ‘inner’ life, and men’s'],
    [`He said, "Don't say 'never'."`, 'He said, “Don’t say ‘never’.”'],
    [`'Tis the '90s ("so")`, '’Tis the ’90s (“so”)'],
    [`life—"all" of it`, 'life—“all” of it'],
    ['“Already” curly’s', '“Already” curly’s'],
  ] as const) {
    assert.equal(curly(straight), right);
    assert.equal(curly(right), right);
  }
});

test('damaged progress is noticed, and what is left of it is kept', () => {
  assert.equal(parseSaved('{"read":["a-001"'), null);
  assert.equal(parseSaved('[]'), null);
  assert.deepEqual(parseSaved('{}'), { saved: EMPTY, whole: true });
  const some = parseSaved(JSON.stringify({ ...EMPTY, read: ['a-001'], days: 7, settings: { speed: 1.5 } }))!;
  assert.equal(some.whole, false);
  assert.deepEqual(some.saved.read, ['a-001']);
  assert.deepEqual(some.saved.days, []);
  assert.equal(some.saved.settings.speed, 1.5);
  assert.equal(some.saved.settings.window, true);
});

test('two open tabs never lose each other’s reading, and come to rest', () => {
  const mine = { ...EMPTY, read: ['a', 'b'], quizzes: { a: true }, kept: [{ id: 'a', headline: 'A' }] };
  const theirs = { ...EMPTY, read: ['a', 'c'], quizzes: { a: false, c: true }, kept: [] };
  const both = join(mine, theirs);
  assert.deepEqual(both.read, ['a', 'c', 'b']);
  assert.deepEqual(both.quizzes, { a: false, c: true });
  // Taking an idea out of the collection in one tab takes it out in the other
  assert.deepEqual(both.kept, []);
  // The other tab then takes this over as it is, so they don't keep answering each other
  assert.equal(JSON.stringify(join(theirs, both)), JSON.stringify(both));
});

test('one sender can’t use up everybody’s notes, and addresses aren’t kept with them', async () => {
  let seen: unknown[] = [];
  const box = { add: (...all: unknown[]) => ((seen = all), true), list: () => [], remove: () => 0 };
  const headers = { origin: 'https://museum.test', 'cf-connecting-ip': '1.2.3.4' };
  await answerNotes(new Request('https://museum.test/notes', { method: 'POST', headers, body: JSON.stringify({ notes: Array.from({ length: 50 }, (_, i) => note(`n${i}`)) }) }), box);
  const [notes, , most, sender] = seen as [unknown[], string, { sender: number; all: number }, string];
  assert.equal(notes.length, 20);
  assert.ok(most.sender < most.all / 10);
  assert.equal(sender, '1.2.3.4');
  assert.ok(!JSON.stringify(notes).includes('1.2.3.4'));
});

test('a talk needs a plain name at TED or YouTube, and says which idea it goes with', () => {
  const talk = { title: 'A', channel: 'TED', why: 'Because.', idea: 7 };
  const talks = talksIn({ talks: { a: { ...talk, ted: 'someone_a_talk' }, b: { ...talk, youtube: 'abc-DEF_123' }, c: talk, d: { ...talk, ted: '../x' }, e: { ...talk, youtube: 'abc"onload' }, f: null } });
  assert.deepEqual([...talks.keys()], ['a', 'b']);
  assert.equal(playerOf(talks.get('a')!), 'https://embed.ted.com/talks/someone_a_talk');
  assert.match(playerOf(talks.get('b')!), /^https:\/\/www\.youtube-nocookie\.com\/embed\/abc-DEF_123\?/);
  assert.equal(pageOfFilm(talks.get('b')!), 'https://www.youtube.com/watch?v=abc-DEF_123');
  assert.equal(ideaOf('the-prince', talks.get('a')!), 'the-prince-007');
  for (const damaged of [null, [], {}, { talks: 3 }, 'x']) assert.equal(talksIn(damaged).size, 0);
});

test('a debate needs a question, a film that can play here, and ideas', () => {
  const debate = { question: 'Why?', room: 'Philosophy', title: 'A', channel: 'B', why: 'Because.', youtube: 'abc-DEF_123', ideas: ['the-prince-007'] };
  const debates = debatesIn({ debates: { a: debate, b: { ...debate, youtube: 'x"' }, c: { ...debate, ideas: 'the-prince-007' }, d: { ...debate, question: undefined }, e: null } });
  assert.deepEqual(debates.map(({ id }) => id), ['a']);
  for (const damaged of [null, [], {}, { debates: 3 }, 'x']) assert.equal(debatesIn(damaged).length, 0);
});

test('the lecture hall and its talks have addresses of their own', () => {
  const rooms = ['Philosophy'];
  for (const hash of ['hall', 'hall-philosophy', 'talk-the-prince', 'debates', 'debate-free-will']) assert.equal(hashFor(placeFor(hash, rooms)), hash);
  assert.equal(placeFor('hall-nowhere', rooms).name, 'Entrance');
});

test('what a visitor puts in the box is told apart', () => {
  assert.equal(given('  ').kind, 'nothing');
  assert.equal(given('pizza').kind, 'text');
  assert.equal(given('money can’t buy happiness').kind, 'text');
  assert.deepEqual(given('www.nature.com/articles/x'), { kind: 'article', url: 'https://www.nature.com/articles/x' });
  for (const link of ['https://youtu.be/abc', 'https://www.youtube.com/watch?v=abc', 'https://example.org/talk.mp3']) assert.equal(given(link).kind, 'recording');
  assert.equal(given('Read https://example.org because it is good').kind, 'text');
  assert.ok(mayNeedHelp('Lately I don’t want to live'));
  assert.ok(!mayNeedHelp('The killing of the king ends the play'));
});

test('an AI app opens with the question in it, or empty when the link can’t carry it', () => {
  const [claude, , gemini] = AI_APPS;
  const { url, filled } = linkInto(claude, 'What is “virtue” & why?\n\nA line');
  assert.ok(filled);
  assert.equal(new URL(url).searchParams.get('q'), 'What is “virtue” & why?\n\nA line');
  assert.deepEqual(linkInto(claude, '”'.repeat(2000)), { url: claude.page, filled: false });
  assert.deepEqual(linkInto(gemini, 'Hello'), { url: gemini.page, filled: false });
});

test('the museum opens only links to ordinary public pages', () => {
  assert.equal(publicPage('http://example.org/a?b=1')?.href, 'https://example.org/a?b=1');
  for (const link of ['https://127.0.0.1/', 'https://[::1]/', 'https://localhost/', 'https://printer.local/', 'https://example.org:8443/', 'https://me:pw@example.org/', 'ftp://example.org/', 'file:///etc/passwd', 'https://museum.continuami.com/notes', 'https://2130706433/', 'x']) {
    assert.equal(publicPage(link), null, link);
  }
  assert.equal(decoded('Tom &amp; &#8220;Jerry&#x201d; &unknown;'), 'Tom & “Jerry” &unknown;');
});

test('a text is split into passages without losing words', () => {
  const text = `Title\n${'One sentence follows another. '.repeat(80)}\nShort end`;
  const passages = passagesOf(text);
  assert.ok(passages.length > 2 && passages.every((passage) => passage.length <= 960));
  assert.equal(passages.join(' ').replace(/\s+/g, ' '), text.replace(/\s+/g, ' ').trim());
  assert.deepEqual(passagesOf(''), []);
});

test('every idea was read again after its words last changed', () => {
  const root = new URL('../../', import.meta.url);
  const read = JSON.parse(readFileSync(new URL('match/ideas.json', root), 'utf8')) as Record<string, string>;
  const { books } = JSON.parse(readFileSync(new URL('catalog.json', root), 'utf8')) as Catalog;
  assert.deepEqual(Object.keys(read).sort(), books.map((book) => book.id).sort());
  for (const { id } of books) {
    const cards = deckOf(id);
    assert.equal(read[id], versionOf(cards), `${id} changed: run npm run snapshot`);
    assert.equal(statSync(new URL(`match/ideas/${id}.bin`, root)).size, cards.length * DEPTH, id);
  }
});

const WHOLE: Classic = {
  headline: 'Friendship needs no reason', insight: 'x'.repeat(80), author: 'Michel de Montaigne', died: '1592', work: 'Essays', edition: 'Translated by Charles Cotton (died 1687)', year: '1877',
  quote: 'Because it was he, because it was I.', place: 'Book 1, chapter 27', link: 'https://www.gutenberg.org/files/3600/3600-h/3600-h.htm', today: 'y'.repeat(80), takeaway: 'Call an old friend.',
  question: 'Why were they friends?', right: 'For no reason but each other', wrong1: 'For money', wrong2: 'For fame', room: 'Philosophy', name: 'Ann',
};

test('a classic idea is whole and free to use before it is sent, and the letter box keeps only what was promised', () => {
  assert.equal(missing(WHOLE, true), null);
  assert.ok(missing(WHOLE, false));
  for (const field of Object.keys(BLANK) as (keyof Classic)[]) assert.ok(missing({ ...WHOLE, [field]: '' }, true), field);
  for (const wrong of [{ died: '1946' }, { died: 'still alive' }, { year: '1931' }, { year: '1877, reprinted 1999' }, { link: 'http://a.org/b' }, { link: 'page 7' }]) assert.ok(missing({ ...WHOLE, ...wrong }, true), JSON.stringify(wrong));
  for (const fine of [{ died: '1945' }, { died: 'about 135' }, { died: '43 BC' }, { year: '1930' }]) assert.equal(missing({ ...WHOLE, ...fine }, true), null, JSON.stringify(fine));

  const codes = newCodes();
  assert.notEqual(codes.ref, codes.key);
  const body = { kind: 'classic', ...WHOLE, ...codes, agreed: true, email: 'ann@example.org' };
  const kept = cleanIdea(body)!;
  assert.deepEqual(kept.idea, { kind: 'classic', ...WHOLE });
  for (const field of Object.keys(LONGEST) as (keyof Classic)[]) {
    if (field !== 'room' && field !== 'link') assert.equal((cleanIdea({ ...body, [field]: 'x'.repeat(5000) })!.idea as unknown as Classic)[field].length, LONGEST[field], field);
  }
  for (const wrong of [{ agreed: false }, { agreed: 'true' }, { name: '' }, { room: 'Kitchen' }, { ref: 'short' }, { key: undefined }, { kind: 'original' }, { kind: 'constructor' }, { link: 'javascript:alert(1)' }]) assert.equal(cleanIdea({ ...body, ...wrong }), null, JSON.stringify(wrong));
  for (const nonsense of [null, undefined, 3, []]) assert.equal(cleanIdea(nonsense), null);
  assert.deepEqual([...new Set(catalog.books.map((b: { category: string }) => b.category))].sort(), [...ROOMS].sort());
  assert.deepEqual(ROOM_NAMES, ROOMS);
});

test('a story is offered for one idea, with a link and a reason', () => {
  const offer = { card: 'walden-004', link: 'https://www.bbc.com/news/1', why: 'Both are about seeing through other eyes.', name: 'Ann' };
  assert.equal(missingOffer(offer, true), null);
  for (const wrong of [{ card: '' }, { link: 'bbc.com' }, { why: 'fits' }, { name: ' ' }]) assert.ok(missingOffer({ ...offer, ...wrong }, true));
  const body = { kind: 'story', ...offer, ...newCodes(), agreed: true };
  assert.deepEqual(cleanIdea(body)!.idea, { kind: 'story', ...offer });
  assert.equal(cleanIdea({ ...body, card: '../x' }), null);
});

test('the AI’s answer fills the card, however the app dresses it up', () => {
  const asked = classicMessage('Montaigne on friendship', true, 'https://museum.test');
  assert.ok(asked.includes('Montaigne on friendship') && asked.includes('search the museum') && !classicMessage('x', false).includes('search the museum'));
  const read = readAnswer(
    ['Here is your card:', '**HEADLINE:** Friendship needs no reason', '- **IDEA**: One line.', 'Author died: 1592', 'AUTHOR: Michel de Montaigne', 'QUOTATION: “Because it was he, because it was I.”', 'LINK: [Gutenberg](https://www.gutenberg.org/files/3600)', 'WHY IT MATTERS TODAY: First.', '', 'Second: still the same part.', 'ROOM: Philosophy.', 'WRONG ANSWER 2: For fame'].join('\r\n'),
  );
  assert.deepEqual(read, { headline: 'Friendship needs no reason', insight: 'One line.', died: '1592', author: 'Michel de Montaigne', quote: 'Because it was he, because it was I.', link: 'https://www.gutenberg.org/files/3600', today: 'First.\n\nSecond: still the same part.', room: 'Philosophy', wrong2: 'For fame' });
  assert.deepEqual(readAnswer('I couldn’t open that page.'), {});
});

test('a passage that already hangs in the museum is recognized', () => {
  const deck = JSON.parse(readFileSync(new URL('../../decks/walden.json', import.meta.url), 'utf8')) as Card[];
  const known = deck[3]!;
  assert.equal(samePassage(known.sourceQuote.toUpperCase().replace(/[.,?]/g, ' '), deck)?.id, known.id);
  assert.equal(samePassage(known.sourceQuote.split(' ').slice(3, 24).join(' '), deck)?.id, known.id);
  assert.equal(samePassage(WHOLE.quote, deck), undefined);
});

test('ideas come only from the museum’s page, and only the key or their own code opens them', async () => {
  let taken: unknown[] = [];
  const box = { addIdea: () => true, withdraw: (...codes: unknown[]) => void (taken = codes), listIdeas: () => ['secret'], hang: () => 1, removeIdeas: () => 1 };
  const codes = newCodes();
  const body = JSON.stringify({ kind: 'classic', ...WHOLE, agreed: true, ...codes });
  const ask = async (init?: RequestInit, query = '') => (await answerContribute(new Request(`https://museum.test/contribute${query}`, init), box)).status;
  const headers = { origin: 'https://museum.test' };
  assert.equal(await ask({ method: 'POST', body, headers }), 200);
  assert.equal(await ask({ method: 'POST', body }), 403);
  assert.equal(await ask({ method: 'POST', body: '{', headers }), 400);
  assert.equal(await ask({ method: 'POST', body: 'x'.repeat(30_000), headers }), 413);
  assert.equal(await ask({ method: 'DELETE', body, headers }), 200);
  assert.deepEqual(taken, [codes.ref, codes.key]);
  assert.equal(await ask({ method: 'DELETE', body }), 403);
  assert.equal(await ask({ method: 'DELETE', body: '{}', headers }), 400);
  for (const method of ['GET', 'PUT', 'DELETE']) {
    assert.equal(await ask({ method, headers }, '?n=1'), 401, method);
    assert.equal(await ask({ method, headers: { authorization: 'Bearer guess' } }, '?n=1'), 401, method);
  }
});

test('the visitors’ wall shows whole ideas only, the newest first, and a visitor’s story opens its window', () => {
  const idea = { id: 'visitor-001', ref: 'a', headline: 'H', insight: 'I', takeaway: 'T', author: 'A', work: 'W', quote: 'Q', citation: 'C', link: 'https://a.org', today: 'D', room: 'History', name: 'N' };
  const story = { ref: 'b', card: 'walden-004', title: 'T', source: 'S', url: 'https://a.org/s', day: '2026-12-20', name: 'Ann' };
  const { visitorIdeas, visitorStories } = contributionsIn({ ideas: [idea, { ...idea, id: 'visitor-002' }, { ...idea, id: '../x' }, { ...idea, name: '' }, null], stories: [story, { ...story, url: 'javascript:1' }, null] });
  assert.deepEqual(visitorIdeas.map(({ id }) => id), ['visitor-002', 'visitor-001']);
  assert.deepEqual(visitorStories, [story]);
  for (const damaged of [null, {}, { ideas: 3, stories: 3 }]) assert.deepEqual(contributionsIn(damaged), { visitorIdeas: [], visitorStories: [] });

  const news = { stories: [{ id: 'x', title: 'X', source: 'S', url: 'https://a.org/x' }], matches: { 'walden-004': ['x'] } };
  const card = { id: 'walden-004', echoEnabled: true };
  assert.deepEqual(storiesFor(card, withStories(news, visitorStories, Date.parse('2026-12-23'))).map(({ id, by }) => [id, by]), [['b', 'Ann'], ['x', undefined]]);
  assert.deepEqual(withStories(news, visitorStories, Date.parse('2027-03-01')), news);
  for (const hash of ['wall', 'my-content', 'contribute', 'bring-classic', 'offer', 'offer-walden-004', 'visitor-001', 'brought-0a1b', 'collection', 'what-you-bring', 'what-you-take', 'visitors']) assert.equal(hashFor(placeFor(hash, [])), hash);
});

test('a contribution stays its visitor’s own until the museum shows it', () => {
  const now = Date.parse('2026-12-23');
  const sent = { ref: 'a', key: 'k', headline: 'x', day: '2026-12-20' };
  assert.equal(standing(sent, [], [], now), 'checking');
  assert.equal(standing({ ...sent, day: '2026-05-01' }, [], [], now), 'yours');
  assert.equal(standing({ ...sent, back: true }, [], [], now), 'yours');
  assert.equal(standing(sent, [{ ref: 'a' }], [], now), 'wall');
  assert.equal(standing(sent, [], [{ ref: 'a' }], now), 'window');
  assert.equal(standing({ ...sent, back: true }, [{ ref: 'a' }], [], now), 'leaving');
});
