# Museum plugin

Lets a reader's own AI (Claude, ChatGPT and others that accept MCP servers) use the Museum of Human Ideas. The reader's own plan pays for the AI. The plugin only searches and reads the public collection, needs no sign-in, and keeps nothing.

| Tool | What it does |
|---|---|
| `search_ideas` | Finds ideas on a subject, in the whole museum, one room, or one book or author |
| `open_idea` | One idea in full, with the quotation and its source |
| `plan_visit` | A shortlist on a theme, each by a different author, for the AI to choose stops from |
| `list_books` | The rooms, their parts and their books |

It also has a ready-made prompt, `ideas_in_the_news`, which asks the reader's AI to pair ideas with this week's news. The AI searches the web itself; the plugin has no news. Ideas whose `echoEnabled` isn't `true` are marked `keep_from_news`.

```bash
npm install
npm test             # against the real collection
npm run typecheck
npm run dev          # http://localhost:8787/mcp
```

## How it works

- `scripts/build.mjs` turns `catalog.json` and `decks/` into a search index and one file per book. Only books in `catalog.json` are included. Both results are rebuilt for each deployment and aren't committed.
- Search matches words, not meanings. The reader's AI supplies synonyms and judges what fits.
- A question may be in English or in any language `catalog.json` offers (Italian, Spanish, French). The translations' headlines, explanations and things to try go into small files in `public/words/`, one per first two letters of a word, read only when a question has words English doesn't. When most of its words are like that, the whole question is read in the other language ("tempo" is time, not a musical speed). They are kept out of the plugin itself, which must stay under the free plan's 3 MB. Answers stay in English; the reader's AI translates.
- `src/links.ts` makes links that open an idea or a room. They follow `app/src/navigation/hash.ts`, and a test in each folder checks it. They appear once `catalog.json` has `webUrl`, the museum's public web address.
- `public/index.html` is the plugin's own page, with its instructions, privacy notice and terms.

## Where it runs

It has been online since 22 December 2026 at `https://museum-ai.continuami.com/mcp`, on G's free Cloudflare plan. This is how it was set up, on Cloudflare's website:

1. **Workers & Pages > Create application > GitHub**, and choose `gbernile/mystash-library`.
2. Name: `museum-of-human-ideas`, exactly. Root directory: `plugin`. Build command: `npm run build`. Deploy command: `npx wrangler deploy`. Then **Save and Deploy**.
3. In its build settings, set the watch paths to `catalog.json`, `decks/*` and `plugin/*`.
4. In its **Domains** tab, add the subdomain `museum-ai` of `continuami.com`. Don't use `continuami.app`: a redirect there sends every address to the main website.

Submit the `museum-ai` address to the directories, not the `workers.dev` one.

Each change to those files on `main` updates the plugin.

The free plan allows 100,000 requests a day and about 10 ms of computing for each. Past that, requests fail until the next day. It never needs a paid Workers plan.

To get into the directories, see [LISTING.md](LISTING.md).
