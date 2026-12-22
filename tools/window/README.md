# The window's news

Pairs today's news with ideas by meaning and publishes the result as one small file, `window.json`, on the `window` branch.
`.github/workflows/window.yml` runs it four times a day; the app only downloads the file.

```bash
npm ci && ./get-model.sh   # the language model, about 80 MB (all-MiniLM-L6-v2, Apache 2.0)
npm test
npm run build              # writes window.json here
```

1. Reads the feeds in `feeds.ts`: sections of BBC News, The Conversation, NPR and Smithsonian Magazine, plus eight magazines. No health or politics sections.
2. Drops stories with sensitive words (`app/src/matcher/match.ts`, plus `neverMatch` in `catalog.json`).
3. Compares each story with every idea in `catalog.json` whose `echoEnabled` is exactly `true`.
4. Keeps up to three stories per idea that are closer than `CLOSE_ENOUGH` (`pair.ts`). Pairs from earlier runs stay for 14 days.

Only titles, sources, links and dates are published, never a story's text. When the file is more than three days old the app
closes the window. GitHub pauses scheduled jobs in a repository with no activity for 60 days; the Actions page turns them back on.

To judge a change, read the pairs: `scores` in `window.json` lists how close each one is.
