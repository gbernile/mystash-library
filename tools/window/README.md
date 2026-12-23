# The window's news

Pairs today's news with ideas by meaning and publishes the result as one small file, `window.json`, on the `window` branch.
`.github/workflows/window.yml` runs it four times a day; the app only downloads the file.

```bash
npm ci && ./get-model.sh   # the small model that finds pairs (Apache 2.0)
npm test
npm run build              # writes window.json and verdicts.json here; a first run fetches the judge (11 GB) and takes hours
```

1. Reads the feeds in `feeds.ts`: sections of BBC News, The Conversation, NPR and Smithsonian Magazine, plus some forty magazines, universities, and science and arts sites. No health or politics sections, and no sites known to sit behind a paywall.
2. Drops stories with sensitive words (`app/src/matcher/match.ts`, plus `neverMatch` in `catalog.json`).
3. Finds pairs that may fit: compares each story with every idea in `catalog.json` whose `echoEnabled` is exactly `true`
   (all-MiniLM-L6-v2), and takes up to five stories per idea, each from a different source.
4. A larger language model, the judge, reads each of those pairs and says how likely it is that they belong together
   (Gemma 4 26B A4B, Apache 2.0, running inside the job: no account, key or cost). Pairs of at least `FITS` (`pair.ts`) stay.
5. The judge also reads each story that would be shown, and leaves out party politics and suffering that the word list missed.
6. One story stands beside five ideas at most, and an idea has three stories at most. No source supplies more than
   15% of the pairs. Pairs from earlier runs stay for 14 days.

The judge needs a machine with 16 GB of memory. `verdicts.json` remembers its answers, so later runs only read new pairs.
A run reads for three hours at most, the most promising pairs first, and leaves the rest to the next one. Change `JUDGE` in
`build.ts` along with the model or its instructions, so that everything is read again.

Measured on 13 to 27 October 2026, a fortnight not used for choosing any setting, with a third of the ideas and by Claude's
reading, without knowing which method chose each pair: against the earlier, smaller judge, the share of loose pairs fell from
26% to 12%, and ideas with a story rose from 52 to 57. Of 13 headlines about party politics in a test set of 377 the judge left
out all 13, and with them 9 harmless ones. `FITS` = 0.5 instead of 0.1 would leave 5% loose pairs and 48 ideas.

On 22 December 2026, with a sixth of the ideas, going from 12 sources to 49 raised ideas with a story from 37 to 69, with about
the same share of loose pairs (13% and 14%). The Conversation's share of the pairs fell from 69% to 31%.

On 23 December 2026, with 240 ideas, reading five stories per idea from different sources, nine
sources more and the limit per source together raised ideas with a story from 24 to 28, and The Conversation's share of the pairs
fell from 19% to 13%. On the whole list its share was 26% before.

Not used because their terms forbid it (read on 23 December 2026): [Aeon and Psyche](https://psyche.co/terms-of-use) allow their feeds
for personal use only, and no use of their pages with AI; [SciTechDaily](https://scitechdaily.com/terms/) allows no automated collection.
Several others have general wording against automated collection although they offer a feed, among them Psychology Today, Quanta, Noema,
Electric Literature and The Public Domain Review. Settle those before the app is in a store.

Only titles, sources, links and dates are published, never a story's text. When the file is more than three days old the app
closes the window. GitHub pauses scheduled jobs in a repository with no activity for 60 days; the Actions page turns them back on.

To judge a change, read the pairs: `scores` in `window.json` lists how surely each one fits.
To try a change on GitHub without publishing, start "Window news" by hand on your branch; the result is attached to the run.
