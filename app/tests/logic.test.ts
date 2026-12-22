import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { inSections } from '../src/content/sections.ts';
import { findStory, isSensitive, score } from '../src/matcher/match.ts';
import { hashFor, placeFor } from '../src/navigation/hash.ts';
import { streakFrom } from '../src/progress/days.ts';
import { nextHour, planReminders } from '../src/reminder/plan.ts';
import { chooseBooks, chooseCard } from '../src/today/chooseTour.ts';

const story = (title: string, summary = '') => ({ id: title, title, summary, source: 'Test' });
const card = (keywords: string[], echoEnabled: unknown = true) => ({ keywords, echoEnabled });

test('the window only opens when echoEnabled is exactly true', () => {
  const stories = [story('Trust and patience in business')];
  assert.ok(findStory(card(['trust', 'patience']), stories));
  for (const flag of [false, undefined, null, 'true', 1]) {
    assert.equal(findStory({ keywords: ['trust', 'patience'], echoEnabled: flag }, stories), null);
  }
});

test('one matching word is not enough; two words or one phrase are', () => {
  assert.equal(findStory(card(['trust', 'geometry']), [story('Trust in banks grows')]), null);
  assert.ok(findStory(card(['trust', 'bank']), [story('Trust in banks grows')]));
  assert.ok(findStory(card(['climate change']), [story('Towns prepare for climate change')]));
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

test('the best-scoring story wins', () => {
  const best = findStory(card(['trust', 'patience', 'planning']), [story('Trust and patience'), story('Trust, patience and planning')]);
  assert.equal(best?.title, 'Trust, patience and planning');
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
