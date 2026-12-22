import { createMcpHandler, type McpHttpHandler } from '@modelcontextprotocol/server';

import { library } from './generated/library.js';
import { museumServer } from './museum.ts';
import { shortlist } from './search.ts';
import type { Card } from './types.ts';

export type Env = {
  ASSETS: { fetch: (url: string) => Promise<Response> };
  /** Given by OpenAI when the plugin is submitted, to prove whose address this is. */
  OPENAI_CHALLENGE?: string;
};

/** The collection is public and nobody signs in, so any page may ask. */
const OPEN = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
  'access-control-allow-headers': '*',
  'access-control-expose-headers': '*',
};

// The free plan allows little computing per request but more at start-up, so the slow first run happens here
museumServer({ library, loadDeck: async () => [] });
shortlist(library, 'time money courage', 12);

let handler: McpHttpHandler | undefined;

function handlerFor(env: Env) {
  const loadDeck = async (bookId: string): Promise<Card[]> => {
    const response = await env.ASSETS.fetch(`https://museum/decks/${bookId}.json`);
    return response.ok ? ((await response.json()) as Card[]) : [];
  };
  return createMcpHandler(() => museumServer({ library, loadDeck }), { maxRequestBodySize: 65_536 });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === '/.well-known/openai-apps-challenge' && env.OPENAI_CHALLENGE) return new Response(env.OPENAI_CHALLENGE);
    if (pathname !== '/mcp') return new Response('Not found', { status: 404 });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: OPEN });
    handler ??= handlerFor(env);
    const answer = await handler.fetch(request);
    const headers = new Headers(answer.headers);
    for (const [name, value] of Object.entries(OPEN)) headers.set(name, value);
    return new Response(answer.body, { status: answer.status, headers });
  },
};
