import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { createMcpHandler } from '@modelcontextprotocol/server';

import { hashFor, placeFor } from '../../app/src/navigation/hash.ts';
import { library } from '../src/generated/library.js';
import { linksTo } from '../src/links.ts';
import { museumServer } from '../src/museum.ts';
import { search, shortlist, varied } from '../src/search.ts';
import { rootsOf } from '../src/words.ts';
import worker from '../src/worker.ts';

const publicFile = (path: string) => new URL(`../public${path}`, import.meta.url);
const env = {
  OPENAI_CHALLENGE: 'token-123',
  ASSETS: {
    fetch: async (url: string) => {
      const file = publicFile(new URL(url).pathname);
      return existsSync(file) ? new Response(readFileSync(file)) : new Response(null, { status: 404 });
    },
  },
};
const ask = (request: Request) => worker.fetch(request, env);

async function connect(answer = ask) {
  const client = new Client({ name: 'test', version: '1' });
  await client.connect(new StreamableHTTPClientTransport(new URL('https://plugin.test/mcp'), { fetch: (url, init) => answer(new Request(url, init)) }));
  return client;
}

type Answer = { ideas: any[]; shortlist: any[]; rooms: any[] } & Record<string, any>;
async function call(client: Client, name: string, args: Record<string, unknown>) {
  const result = await client.callTool({ name, arguments: args });
  return { error: result.isError ? JSON.stringify(result.content) : undefined, answer: result.structuredContent as Answer };
}

test('forms of a word meet, and small words are left out', () => {
  assert.deepEqual(rootsOf('How do I stop studying my habits?'), rootsOf('stopped, studies, habit'));
  assert.deepEqual(rootsOf('of the and'), []);
});

test('a search finds the ideas on a subject, best first', () => {
  const found = search(library, 'anger temper');
  assert.ok(found.length > 5);
  assert.ok(found.every((one, i) => !i || one.score <= found[i - 1]!.score));
  assert.ok(varied(found, 10, 2).every((one, _, all) => all.filter((other) => other.book === one.book).length <= 2));
  // Names that every JavaScript object carries must not count as words, also when no idea uses them
  const { constructor: _used, ...words } = library.words;
  assert.deepEqual(search({ ...library, words }, 'constructor __proto__ xyzzy'), []);
});

test('a question in Italian, Spanish or French finds ideas through the translations', async () => {
  const client = await connect();
  for (const [query, expected] of [
    ['tempo libertà felicità', /happiness|freedom|time/i],
    ['amistad confianza', /friend|trust/i],
    ['colère patience', /anger|patience/i],
  ] as const) {
    const { answer } = await call(client, 'search_ideas', { query, limit: 3 });
    assert.ok(answer.ideas.length === 3 && answer.ideas.some((idea) => expected.test(idea.headline)), `${query}: ${answer.ideas.map((idea) => idea.headline).join(' | ')}`);
  }
  // An English question is answered from the English words, as before
  assert.deepEqual((await call(client, 'search_ideas', { query: 'majority tyranny', limit: 3 })).answer.ideas.length, 3);
});

test('a room or a book narrows the search', () => {
  assert.ok(search(library, 'power', { room: 'Strategy' }).every((one) => one.book.room === 'Strategy'));
  const seneca = search(library, 'time', { book: 'seneca' });
  assert.ok(seneca.length && seneca.every((one) => one.book.author.includes('Seneca')));
});

test('a shortlist never repeats an author, and reaches several rooms', () => {
  const chosen = shortlist(library, 'courage fear', 12);
  assert.equal(chosen.length, 12);
  assert.equal(new Set(chosen.map((one) => one.book.author)).size, 12);
  assert.ok(new Set(chosen.map((one) => one.book.room)).size >= 4);
});

test('links open the places the app knows', () => {
  const links = linksTo('https://museum.test/');
  const hash = (url?: string) => new URL(url!).hash.slice(1);
  assert.equal(hash(links.idea('meditations-001')), hashFor({ name: 'Idea', params: { id: 'meditations-001', walk: 'book' } }));
  for (const { name } of library.rooms) {
    assert.deepEqual(placeFor(hash(links.room(name)), library.rooms.map((room) => room.name)), { name: 'Room', params: { room: name } });
  }
  assert.equal(linksTo(undefined).idea('meditations-001'), undefined);
});

test('every tool is described for the directories and only reads', async () => {
  const { tools } = await (await connect()).listTools();
  assert.deepEqual(tools.map((tool) => tool.name).sort(), ['list_books', 'open_idea', 'plan_visit', 'search_ideas']);
  for (const tool of tools) {
    assert.ok(tool.title && tool.description);
    assert.deepEqual([tool.annotations?.readOnlyHint, tool.annotations?.destructiveHint, tool.annotations?.openWorldHint], [true, false, false]);
  }
});

test('a reader’s AI can search, open an idea, plan a visit and see the rooms', async () => {
  const client = await connect();
  const { answer: found } = await call(client, 'search_ideas', { query: 'majority tyranny', limit: 3 });
  assert.equal(found.ideas.length, 3);
  const { answer: idea } = await call(client, 'open_idea', { id: found.ideas[0].id });
  assert.equal(idea.headline, found.ideas[0].headline);
  assert.ok(idea.quotation && idea.source && idea.background);
  assert.equal((await call(client, 'plan_visit', { theme: 'friendship trust' })).answer.shortlist.length, 12);
  const { answer: all } = await call(client, 'list_books', {});
  const listed = all.rooms.flatMap((room) => room.parts.flatMap((part: { books: string[] }) => part.books));
  assert.equal(listed.length, library.books.length);
});

test('answers link into the museum once it has a web address', async () => {
  const at = (webUrl?: string) => {
    const handler = createMcpHandler(() => museumServer({ library: { ...library, webUrl }, loadDeck: async () => [] }));
    return connect((request) => handler.fetch(request));
  };
  const client = await at('https://museum.test');
  assert.match(client.getInstructions()!, /museum_url/);
  const { answer: visit } = await call(client, 'plan_visit', { theme: 'patience waiting' });
  for (const stop of visit.shortlist) {
    assert.equal(stop.museum_url, `https://museum.test/#idea-${stop.id}`);
    assert.equal(stop.room_url, `https://museum.test/#room-${stop.room.toLowerCase()}`);
  }
  const { answer: all } = await call(client, 'list_books', {});
  assert.ok(all.rooms.every((room) => room.museum_url.startsWith('https://museum.test/#room-')));

  const without = await at(undefined);
  assert.doesNotMatch(without.getInstructions()!, /museum_url/);
  assert.ok((await call(without, 'search_ideas', { query: 'patience' })).answer.ideas.every((idea) => !idea.museum_url && !idea.room_url));
});

test('a ready-made prompt pairs ideas with the news, and grave ideas are marked', async () => {
  const client = await connect();
  const { prompts } = await client.listPrompts();
  assert.deepEqual(prompts.map((prompt) => prompt.name), ['ideas_in_the_news']);
  const textFor = async (args: Record<string, string>) => {
    const { content } = (await client.getPrompt({ name: 'ideas_in_the_news', arguments: args })).messages[0]!;
    return content.type === 'text' ? content.text : '';
  };
  assert.match(await textFor({ theme: 'patience' }), /about patience with this week’s news/);
  assert.match(await textFor({}), /Ideas with this week’s news/);

  const flagged = (book: string) => JSON.parse(readFileSync(new URL(`../../decks/${book}.json`, import.meta.url), 'utf8')).filter((card: any) => card.echoEnabled !== true).map((card: any) => card.id);
  const expected = library.books.flatMap((book) => flagged(book.id));
  assert.ok(expected.length);
  assert.deepEqual(library.ideas.filter((idea) => idea.noNews).map((idea) => idea.id), expected);
  assert.equal((await call(client, 'open_idea', { id: expected[0] })).answer.keep_from_news, true);
  assert.equal((await call(client, 'open_idea', { id: 'meditations-001' })).answer.keep_from_news, undefined);
});

test('every idea in the index can be opened', async () => {
  const decks = new Map<string, Set<string>>();
  for (const { id, book } of library.ideas) {
    const bookId = library.books[book]!.id;
    if (!decks.has(bookId)) decks.set(bookId, new Set(JSON.parse(readFileSync(publicFile(`/decks/${bookId}.json`), 'utf8')).map((card: { id: string }) => card.id)));
    assert.ok(decks.get(bookId)!.has(id), id);
  }
});

test('mistakes are explained', async () => {
  const client = await connect();
  assert.match((await call(client, 'open_idea', { id: '../../catalog' })).error!, /search_ideas/);
  assert.match((await call(client, 'search_ideas', { query: 'time', book: 'Harry Potter' })).error!, /list_books/);
  assert.ok((await call(client, 'search_ideas', { query: 'time', room: 'Cellar' })).error);
});

test('only the plugin’s own addresses answer', async () => {
  assert.equal((await ask(new Request('https://plugin.test/other'))).status, 404);
  assert.equal(await (await ask(new Request('https://plugin.test/.well-known/openai-apps-challenge'))).text(), 'token-123');
  const preflight = await ask(new Request('https://plugin.test/mcp', { method: 'OPTIONS' }));
  assert.equal(preflight.headers.get('access-control-allow-origin'), '*');
});
