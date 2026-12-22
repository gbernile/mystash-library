import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { bestVoice, scriptFor, sentences } from '../src/audio/script.ts';
import { inSections } from '../src/content/sections.ts';
import { findStories, isSensitive, score } from '../src/matcher/match.ts';
import { explain, modelFor, PROVIDER_IDS, PROVIDERS } from '../src/guide/providers.ts';
import { hashFor, placeFor } from '../src/navigation/hash.ts';
import { streakFrom } from '../src/progress/days.ts';
import { blocksIn, blocksOf, licenceOf, noticeOf, openText, pageOf, runsOf, type Block, type BookIndex } from '../src/reader/text.ts';
import { nextHour, planReminders } from '../src/reminder/plan.ts';
import { FEEDS, parseFeed } from '../src/sources/feeds.ts';
import { chooseBooks, chooseCard, chooseSpares } from '../src/today/chooseTour.ts';

const story = (title: string, summary = '') => ({ id: title, title, summary, source: 'Test' });
const card = (keywords: string[], echoEnabled: unknown = true) => ({ keywords, echoEnabled });

const titles = (keywords: string[], ...stories: ReturnType<typeof story>[]) => findStories(card(keywords), stories).map((s) => s.title);

test('the window only opens when echoEnabled is exactly true', () => {
  const stories = [story('Trust and patience in business')];
  assert.equal(findStories(card(['trust', 'patience']), stories).length, 1);
  for (const flag of [false, undefined, null, 'true', 1]) {
    assert.deepEqual(findStories({ keywords: ['trust', 'patience'], echoEnabled: flag }, stories), []);
  }
});

test('one matching word is not enough; two words or one phrase are', () => {
  assert.equal(titles(['trust', 'geometry'], story('Trust in banks grows')).length, 0);
  assert.equal(titles(['trust', 'bank'], story('Trust in banks grows')).length, 1);
  assert.equal(titles(['climate change'], story('Towns prepare for climate change')).length, 1);
});

test('a story must be about the subject, not only mention it', () => {
  assert.equal(titles(['trust', 'patience', 'planning'], story('A quiet year', 'It took trust and patience.')).length, 0);
  assert.equal(titles(['trust', 'patience', 'planning'], story('A quiet year', 'It took trust, patience and planning.')).length, 1);
  assert.equal(titles(['trust', 'patience', 'planning'], story('A year of trust', 'It took patience.')).length, 1);
});

test('words that fit any story prove nothing', () => {
  assert.equal(titles(['means', 'ends', 'time', 'work'], story('What it means when work ends on time')).length, 0);
});

test('keywords match whole words and simple plurals, and repeats count once', () => {
  assert.equal(score(['art'], 'The party started'), 0);
  assert.equal(score(['habits', 'habit'], 'A habit worth keeping'), 1);
  assert.equal(score(['economies'], 'A small economy'), 1);
});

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

test('the best stories come first, three at most', () => {
  const found = titles(['trust', 'patience', 'planning'], story('Trust and patience'), story('Trust, patience and planning'), story('Patience and trust'), story('Planning on trust'));
  assert.equal(found.length, 3);
  assert.equal(found[0], 'Trust, patience and planning');
});

const RSS = `<rss><channel><title>BBC News</title><item>
  <title><![CDATA[Bakers &amp; makers: it's back]]></title><description><![CDATA[A <b>small</b> revival.]]></description>
  <link>https://www.bbc.co.uk/news/articles/a?x=1&amp;y=2</link><pubDate>Mon, 21 Dec 2026 10:00:00 GMT</pubDate></item>
  <item><title>Old</title><link>https://www.bbc.co.uk/old</link><pubDate>Mon, 02 Nov 2026 10:00:00 GMT</pubDate></item>
  <item><title>Unsafe</title><link>javascript:alert(1)</link><pubDate>Mon, 21 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>`;
const ATOM = `<feed xml:lang="en"><title>The Conversation</title><link rel="self" href="https://theconversation.com/feed"/><entry>
  <published>2026-12-21T14:25:52Z</published><updated>2026-12-21T14:25:52Z</updated>
  <link rel="alternate" type="text/html" href="https://theconversation.com/letters-1"/><title>Why we still write letters</title>
  <content type="html">&lt;figure&gt;&lt;figcaption&gt;A photo&lt;/figcaption&gt;&lt;/figure&gt;&lt;p&gt;Letters &amp;amp; patience.&lt;/p&gt;</content></entry></feed>`;

test('news feeds of both kinds are read, without old stories or unsafe links', () => {
  const now = Date.parse('2026-12-22T12:00:00Z');
  assert.deepEqual(parseFeed(RSS, 'BBC News', now), [
    {
      id: 'https://www.bbc.co.uk/news/articles/a?x=1&y=2',
      title: "Bakers & makers: it's back",
      summary: 'A small revival.',
      source: 'BBC News',
      url: 'https://www.bbc.co.uk/news/articles/a?x=1&y=2',
    },
  ]);
  const [letter] = parseFeed(ATOM, 'The Conversation', now);
  assert.equal(letter?.url, 'https://theconversation.com/letters-1');
  assert.equal(letter?.title, 'Why we still write letters');
  assert.equal(letter?.summary, 'Letters & patience.');
  assert.deepEqual(parseFeed('<html>Not a feed</html>', 'x', now), []);
  assert.ok(FEEDS.every((f) => f.url.startsWith('https://')));
});

test('the audio guide reads a card in sentences and leaves nothing out', () => {
  const said = scriptFor(
    { headline: 'Trust takes time', insight: 'J. S. Mill disagreed. “Why?” he asked. Dr. Bain knew.', takeaway: 'Wait a day.' },
    { author: 'John Stuart Mill', shortTitle: 'On Liberty' },
  );
  assert.deepEqual(said, ['Trust takes time.', 'John Stuart Mill, On Liberty.', 'J. S. Mill disagreed.', '“Why?” he asked.', 'Dr. Bain knew.', 'Wait a day.']);
  const text = 'One thing. Another, at 3.5 percent! Is that all? Yes.';
  assert.equal(sentences(text).join(' '), text);
});

test('the audio guide picks an English voice, and only when one stands out', () => {
  const voice = (name: string, language: string, quality = 'Default') => ({ identifier: name, name, language, quality });
  assert.equal(bestVoice([voice('Elsa', 'it-IT', 'Enhanced'), voice('Sam', 'en-US'), voice('Kate', 'en-GB', 'Enhanced')])?.name, 'Kate');
  assert.equal(bestVoice([voice('Elsa', 'it-IT', 'Enhanced'), voice('Sam', 'en-US')]), undefined);
});

test('each AI service gets its key in a header, never in the address, and its answer is read', () => {
  const question = { system: 'S', turns: [{ role: 'user' as const, text: 'Q' }] };
  const replies = {
    gemini: { candidates: [{ content: { parts: [{ text: 'hidden', thought: true }, { text: 'Hello' }] } }] },
    openai: { output: [{ type: 'reasoning' }, { type: 'message', content: [{ type: 'output_text', text: 'Hello' }] }] },
    anthropic: { stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: 'Hello' }] },
  };
  for (const id of PROVIDER_IDS) {
    const { url, headers, body } = PROVIDERS[id].request('SECRET', modelFor(id), question);
    assert.ok(url.startsWith('https://') && !url.includes('SECRET') && !JSON.stringify(body).includes('SECRET'), id);
    assert.ok(JSON.stringify(headers).includes('SECRET'), id);
    assert.equal(PROVIDERS[id].read(replies[id]), 'Hello', id);
    assert.equal(PROVIDERS[id].read({}), '', id);
  }
  assert.equal(PROVIDERS.anthropic.read({ stop_reason: 'refusal', content: [{ type: 'text', text: 'x' }] }), '');
});

test('the catalogue can name a newer AI model, but nothing else', () => {
  assert.equal(modelFor('gemini', { gemini: 'gemini-5-flash' }), 'gemini-5-flash');
  for (const bad of ['../../other', 'a b', '', 7, null]) assert.equal(modelFor('gemini', { gemini: bad }), PROVIDERS.gemini.model);
});

test('AI errors say what to do', () => {
  assert.match(explain(400, '{"error":{"message":"API key not valid. Please pass a valid API key."}}'), /key wasn’t accepted/);
  assert.match(explain(400, '{"error":{"message":"Your credit balance is too low"}}'), /no credit/);
  assert.match(explain(429, '{"error":{"code":"insufficient_quota"}}'), /no credit/);
  assert.match(explain(429, ''), /limit/);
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
    { name: 'Idea', params: { id: 'walden-001', walk: 'today' } },
    { name: 'Window', params: { id: 'art-of-war-012' } },
    { name: 'Listen', params: { id: 'walden-001', walk: 'today' } },
    { name: 'Guide', params: undefined },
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
      const at: Block | undefined = blocksOf(text, page).find((b) => b.from <= line && b.to > line);
      assert.ok(at, `${card.id} is not on its page`);
      const quote = new Set(words(card.sourceQuote));
      assert.ok(words(at.text).filter((w) => quote.has(w)).length >= 3, `${card.id} opens at another passage`);
    }
    if (index.edition === 'Public domain') continue;
    const licence = licenceOf(text).map((b) => b.text).join(' ');
    assert.equal(!!noticeOf(text), index.edition === 'Project Gutenberg', id);
    assert.match(licence, index.edition === 'Project Gutenberg' ? /for the use of anyone anywhere.*START: FULL LICENSE/is : /Uncopyright/, id);
  }
});
