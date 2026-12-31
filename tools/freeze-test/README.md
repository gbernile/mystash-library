# Freeze test

Two sweeps of the **live** museum (https://museum.continuami.com), Runs 1 and 2 of the testing plan. They only read;
nothing is sent to the note tab or the contributors' storage. Each writes a short report (`report-screens.md`,
`report-library.md`) and exits 1 when it finds a failure. `.github/workflows/freeze-test.yml` runs both every night
and on demand (Actions > Freeze test > Run workflow); the reports are on the run's page.

```sh
cd tools/freeze-test && npm ci
node library-sweep.mjs              # Run 2, about 5 minutes; --no-outside skips Gutenberg, TED, YouTube… (under a minute)
node screen-sweep.mjs               # Run 1, about 20 minutes; --quick = phone size, English and the first other language
```

Options: `--site <address>` sweeps another copy of the museum (a preview, or `npx wrangler dev`). `CHROME=/path/to/chrome`
names the browser when Playwright has none of its own. From a Claude container, put `NODE_USE_ENV_PROXY=1` in front,
or Node's own `fetch` can't get out.

**Run 1, screens.** About 125 addresses: every fixed screen, the three screens of each room, a debate, and for ten books
(one per room, then others with the whole text) the ideas list, an idea, its audio page, talk, edition, reader,
passage and contents. Each in every language the catalogue offers, at phone (412×915) and laptop (1366×768) size.
Fails on: errors on the page or in the console, museum files answering 400 or more, blank screens, a deep address that
falls back to the entrance, sideways scrolling, pictures that don't load, and English sentences from
`app/src/i18n/<language>.ts` left on a translated screen. Warns on tap targets under 32 px (the note tab is narrow on
purpose and isn't counted). Walks: Come in and back, reload on a deep address, a browser set to the language gets it.

**Run 2, library.** Every book in the live catalogue: the deck loads, its count matches, every idea has its words and a
complete quiz; every offered language has every book and idea, with as many quiz options as the English; both picture
sizes; the reader's index and text files, and that every idea has a place in the text; a talk for every book, and talks
and debates point at ideas that exist. Then every TED page, YouTube video (oEmbed) and source page, two at a time per
site. A site that answers 429 (Wikimedia does to automated checks) is a warning, not a failure. It also prints how
often the right quiz answer is the single longest option: about a third is fair.

**Run 4, forms and private storage** (`forms-run.mjs`, about 4 minutes). Needs `MUSEUM_KEY`, the key for `/notes` and
`/contribute`, so it can delete what it sends; never put the key in the repo or in a workflow. It is not part of the
nightly run, because it writes to the live storage. It sends a note, a story and a classic idea marked
"TEST, freeze run", checks each arrives, takes the two contributions back from "What you bring" as a visitor would,
and deletes all three with the key. Then: Analyze my content with seven very different texts (four ideas each, never a
refusal), Private collection across a reload, the visitors' book count, Today's Special on three days with a fixed clock,
and the audio guide with a stand-in voice (each language gets its own voice; a faster speed reaches it).
Report: `report-forms.md`, plus a screenshot for each failed step.
