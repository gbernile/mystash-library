# The window's news

Pairs today's news with ideas by meaning and publishes the result as one small file, `window.json`, on the `window` branch.
`.github/workflows/window.yml` runs it four times a day; the app only downloads the file.

```bash
npm ci && ./get-model.sh   # the two language models, about 5 GB (Apache 2.0)
npm test
npm run build              # writes window.json and verdicts.json here; the first run takes about 20 minutes
```

1. Reads the feeds in `feeds.ts`: sections of BBC News, The Conversation, NPR and Smithsonian Magazine, plus eight magazines. No health or politics sections.
2. Drops stories with sensitive words (`app/src/matcher/match.ts`, plus `neverMatch` in `catalog.json`).
3. Finds pairs that may fit: compares each story with every idea in `catalog.json` whose `echoEnabled` is exactly `true`
   (all-MiniLM-L6-v2), and takes up to two stories per idea.
4. Reads each of those pairs with a small language model (Gemma 4 E4B, running inside the job: no account, key or cost) that
   says whether they truly belong together. `verdicts.json` remembers the answers, so later runs only read new pairs.
5. Keeps the pairs that score at least `CLOSE_ENOUGH` (`pair.ts`). Pairs from earlier runs stay for 14 days.

Measured on 24 November to 8 December 2026 (149 books, 397 stories): the judge raised ideas with a story from 94 to 176 and
the share of pairs that made sense from 77% to 83%, by Claude's reading, without knowing which method chose each pair.

Only titles, sources, links and dates are published, never a story's text. When the file is more than three days old the app
closes the window. GitHub pauses scheduled jobs in a repository with no activity for 60 days; the Actions page turns them back on.

To judge a change, read the pairs: `scores` in `window.json` lists how close each one is.
