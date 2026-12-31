import { McpServer, type ToolErrorResult } from '@modelcontextprotocol/server';
import * as z from 'zod';

import { linksTo } from './links.ts';
import { booksNamed, shortlist, search, varied, type Found, type MoreWords } from './search.ts';
import type { Card, Library } from './types.ts';
import { rootsOf } from './words.ts';

type Museum = {
  library: Library;
  loadDeck: (bookId: string) => Promise<Card[]>;
  /** The translations' entries for these words (Italian, Spanish, French), loaded only when a question needs them. */
  loadWords?: (words: string[]) => Promise<MoreWords>;
};

const READS_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

const short = z.object({
  id: z.string().describe('The idea’s ID, for open_idea'),
  headline: z.string(),
  takeaway: z.string().describe('Something to try'),
  book: z.string(),
  author: z.string(),
  room: z.string(),
  museum_url: z.string().optional().describe('Opens this idea in the museum'),
  room_url: z.string().optional().describe('Opens the room this idea hangs in'),
  keep_from_news: z.literal(true).optional().describe('This idea is about grave suffering. Don’t pair it with a news story'),
});

const problem = (text: string): ToolErrorResult => ({ isError: true, content: [{ type: 'text' as const, text }] });

/** How to pair ideas with the news. The museum has no news itself: the reader's AI looks for it. */
const NEWS_RULES =
  'Search the web for real stories from the past seven days, from trusted news sources, and give each one’s headline, source, date and link. Choose calm subjects such as science, work, technology, nature or the arts, not deaths, disasters, wars, crimes or party politics. Leave out ideas marked keep_from_news. If you can’t search the web, or nothing fits well, say so and don’t invent a story. If the reader brings their own story, text or subject, none of these limits apply: work with it, whatever it is about. For each pair, say what the idea helps us see in the story and where the comparison breaks down.';

/** The museum as a reader's own AI sees it. Everything here only reads the public collection. */
export function museumServer({ library, loadDeck, loadWords }: Museum): McpServer {
  const links = linksTo(library.webUrl);
  const roomNames = library.rooms.map((room) => room.name);
  const room = z.enum(roomNames).optional().describe('Only this room of the museum');
  const count = `${library.ideas.length.toLocaleString('en')} ideas from ${library.books.length} classic books`;

  // Words English doesn't have are looked up in the translations. When most of the question is like that, it is in another
  // language, and all its words are read as that language's: "tempo" is time in Italian, not a musical speed.
  const moreFor = async (question: string): Promise<MoreWords> => {
    const words = [...new Set(rootsOf(question))];
    const missing = words.filter((word) => !Object.hasOwn(library.words, word));
    if (!missing.length || !loadWords) return {};
    return loadWords(missing.length * 2 >= words.length ? words : missing).catch(() => ({}));
  };

  const summary = ({ idea, book }: Found) => ({
    id: idea.id,
    headline: idea.headline,
    takeaway: idea.takeaway,
    book: book.title,
    author: book.author,
    room: book.room,
    museum_url: links.idea(idea.id),
    room_url: links.room(book.room),
    keep_from_news: idea.noNews,
  });

  const server = new McpServer(
    { name: 'museum-of-human-ideas', title: 'Museum of Human Ideas', version: '1.0.0' },
    {
      instructions: `The Museum of Human Ideas holds ${count}, all in the public domain, arranged in rooms: ${roomNames.join(', ')}. Each idea has a short explanation, something to try, and a word-for-word quotation with its source. The explanations are the museum’s own; only the quotation is the author’s words.${library.webUrl ? ' Results carry links into the museum: museum_url opens the idea or room itself, and room_url the room an idea hangs in. Readers like to go and look, so link each idea and room you mention.' : ''} When a reader asks to connect ideas with the news: ${NEWS_RULES}`,
    },
  );

  server.registerTool(
    'search_ideas',
    {
      title: 'Search the museum',
      description: `Searches ${count} by subject and returns short summaries, best match first. The words may be English, Italian, Spanish or French; the summaries are in English. It matches words, not meanings, so a few related words work better than a sentence, such as "anger temper patience".`,
      inputSchema: z.object({
        query: z.string().trim().min(1).max(300).describe('A few words on the subject, with close synonyms'),
        room,
        book: z.string().trim().min(1).max(120).optional().describe('Only books with these words in the title or the author’s name'),
        limit: z.number().int().min(1).max(20).default(6),
      }),
      outputSchema: z.object({ ideas: z.array(short) }),
      annotations: READS_ONLY,
    },
    async ({ query, room, book, limit }) => {
      if (book && !booksNamed(library, book).size) return problem(`The museum has no book or author matching “${book}”. list_books shows what it has.`);
      const found = varied(search(library, query, { room, book }, await moreFor(query)), limit, book ? limit : 2);
      return { structuredContent: { ideas: found.map(summary) } };
    },
  );

  server.registerTool(
    'open_idea',
    {
      title: 'Open an idea',
      description: 'Returns one idea in full: the explanation, the background, something to try, and the word-for-word quotation with its source.',
      inputSchema: z.object({ id: z.string().trim().max(120).describe('An ID from search_ideas or plan_visit, such as meditations-001') }),
      outputSchema: short.extend({
        explanation: z.string(),
        background: z.string(),
        quotation: z.string().describe('The author’s own words, or the named translator’s'),
        source: z.string(),
        source_url: z.string().optional().describe('The full text of the book, free to read'),
      }),
      annotations: READS_ONLY,
    },
    async ({ id }) => {
      const idea = library.ideas.find((one) => one.id === id);
      if (!idea) return problem(`The museum has no idea with the ID “${id}”. search_ideas gives the right IDs.`);
      const book = library.books[idea.book]!;
      const card = (await loadDeck(book.id)).find((one) => one.id === id);
      if (!card) return problem('This idea can’t be opened right now. Try again in a few minutes.');
      return {
        structuredContent: {
          ...summary({ idea, book, score: 0 }),
          explanation: card.insight,
          background: card.deepDive,
          quotation: card.sourceQuote,
          source: card.sourceCitation,
          source_url: card.sourceUrl,
        },
      };
    },
  );

  server.registerTool(
    'plan_visit',
    {
      title: 'Plan a visit',
      description:
        'Returns a shortlist for a walk through the museum on one theme: up to twelve ideas, each by a different author and from as many rooms as possible, to choose a few stops from. It matches words, not meanings, so some of the shortlist may not fit the theme. A few related words work best, such as "grief loss comfort courage".',
      inputSchema: z.object({
        theme: z.string().trim().min(1).max(300).describe('A few words on the theme, with close synonyms'),
        room,
      }),
      outputSchema: z.object({ shortlist: z.array(short) }),
      annotations: READS_ONLY,
    },
    async ({ theme, room }) => ({ structuredContent: { shortlist: shortlist(library, theme, 12, room, await moreFor(theme)).map(summary) } }),
  );

  server.registerTool(
    'list_books',
    {
      title: 'See the rooms and books',
      description: 'Lists the museum’s rooms, the parts of each room, and the books in them. Give a room to see only that one.',
      inputSchema: z.object({ room }),
      outputSchema: z.object({
        rooms: z.array(
          z.object({
            name: z.string(),
            museum_url: z.string().optional().describe('Opens this room in the museum'),
            parts: z.array(z.object({ name: z.string(), books: z.array(z.string()) })),
          }),
        ),
      }),
      annotations: READS_ONLY,
    },
    async ({ room: only }) => ({
      structuredContent: {
        rooms: library.rooms
          .filter(({ name }) => !only || name === only)
          .map(({ name, sections }) => {
            const books = library.books.filter((book) => book.room === name);
            const titles = (part?: string) => books.filter((book) => book.section === part).map((book) => `${book.title} (${book.author})`);
            const parts = [...sections.map((part) => ({ name: part, books: titles(part) })), { name: 'Other', books: titles(undefined) }];
            return { name, museum_url: links.room(name), parts: parts.filter((part) => part.books.length) };
          }),
      },
    }),
  );

  server.registerPrompt(
    'ideas_in_the_news',
    {
      title: 'Ideas in this week’s news',
      description: 'Pairs ideas from the museum with real stories from this week’s news.',
      argsSchema: z.object({ theme: z.string().trim().max(300).optional().describe('A theme, such as patience. Leave it empty for a surprise') }),
    },
    ({ theme }) => ({
      messages: [
        {
          role: 'user' as const,
          content: {
            type: 'text' as const,
            text: `Pair three ideas from the Museum of Human Ideas${theme ? ` about ${theme}` : ''} with this week’s news. ${NEWS_RULES} Open each idea before you write about it, quote one line of the original, and link the idea and its room in the museum. Keep it short, in plain, modern English.`,
          },
        },
      ],
    }),
  );

  return server;
}
