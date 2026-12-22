# Museum plugin

Lets a reader's own AI (Claude, ChatGPT and others that accept MCP servers) use the Museum of Human Ideas. The reader's own plan pays for the AI. The plugin only searches and reads the public collection, needs no sign-in, and keeps nothing.

| Tool | What it does |
|---|---|
| `search_ideas` | Finds ideas on a subject, in the whole museum, one room, or one book or author |
| `open_idea` | One idea in full, with the quotation and its source |
| `plan_visit` | A shortlist on a theme, each by a different author, for the AI to choose stops from |
| `list_books` | The rooms, their parts and their books |

```bash
npm install
npm test             # against the real collection
npm run typecheck
npm run dev          # http://localhost:8787/mcp
```

## How it works

- `scripts/build.mjs` turns `catalog.json` and `decks/` into a search index and one file per book. Only books in `catalog.json` are included. Both results are rebuilt for each deployment and aren't committed.
- Search matches words, not meanings. The reader's AI supplies synonyms and judges what fits.
- `src/links.ts` makes links that open an idea or a room. They follow `app/src/navigation/hash.ts`, and a test in each folder checks it. They appear once `catalog.json` has `webUrl`, the museum's public web address.
- `public/index.html` is the plugin's own page, with its instructions, privacy notice and terms.

## Putting it online (once, free)

On Cloudflare's website:

1. **Workers & Pages > Create application > GitHub**, and choose `gbernile/mystash-library`.
2. Name: `museum-of-human-ideas`, exactly. Root directory: `plugin`. Build command: `npm run build`. Deploy command: `npx wrangler deploy`. Then **Save and Deploy**.
3. In its build settings, set the watch paths to `catalog.json`, `decks/*` and `plugin/*`.
4. In its **Domains** tab, add a new subdomain of G's domain, such as `ai.example.com`. The domain's main address stays free for the web version of the museum.

The plugin's address is that subdomain followed by `/mcp`. Submit that address to the directories, not the `workers.dev` one.

After that, each change to those files on `main` updates the plugin.

The free plan allows 100,000 requests a day and about 10 ms of computing for each. Past that, requests fail until the next day. It never needs a paid Workers plan.

To get into the directories, see [LISTING.md](LISTING.md).
