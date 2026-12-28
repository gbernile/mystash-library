# German translation: how to run it

Goal: `decks/de/<book>.json` for all 329 books in `catalog.json`, on branch `gpt/german`. French runs at the same time in another chat on
`gpt/french`: never touch that branch, and use your own clone or worktree. No pull request, no push to `main`.

## Start of every chat

1. Check out `gpt/german` and pull. If it does not exist, create it from `origin/claude/project-thread-gg12cq` and push it.
2. Run `python3 handoff/check-de.py --left`. It says how many books are done and which come next.
3. If the work environment went offline earlier, first finish or discard a half-written book. Finished books are safe on GitHub.

## Order

First `self-reliance`, `a-christmas-carol` and `origin-of-species`. Claude reads these three and sends corrections, but do not wait: carry on
with the other books in `catalog.json` order, skipping every book that already has a file in `decks/de`.

## One book at a time

1. A NEW subagent translates the book. It reads the English deck, writes the German file itself, and answers in one line.
2. Another NEW subagent does the second reading and corrects the file: every quotation and every quiz in full beside the English, plus one
   idea in five complete. A real mistake of meaning in that sample means reading the whole book.
3. Run `python3 handoff/check-de.py <book>` until it prints `OK`.
4. Commit that book, with any new glossary rows and error rows, and PUSH before you start the next one. The environment can go offline at any
   moment, and only pushed work survives.

Never give a subagent a second book. Never print book text, file contents or long script output in the main chat: that fills it up. Do not
wait for an answer between books, and do not stop to ask about a title or a doubt: follow the rules, log it, and go on.

If a push or the environment fails, try again a few times over ten minutes. If it still fails, stop and say so at once, in one line that
names the last book pushed.

## Rules for every subagent

- Read `tools/i18n/brief.md` ("How to translate" and "Per language", de), `handoff/i18n-glossary-de.md`, and
  `decks/it/self-reliance.json` as the model of the file format. Set `"language": "de"` and `"reviewed": false`.
- Write plain, warm, natural German for an average reader on a phone. Never talk down, never sound like an office. Short sentences, verbs
  rather than chains of nouns, no needless English words. Say exactly what the English says: add nothing, drop nothing.
- Address the reader as `du`, lower-case, never `Sie`. Inside a quotation or a story, people address each other as suits their time.
- Headlines: German sentence case, three to nine words. Where the English headline is an instruction, use the du imperative
  ("Vergleiche die Fakten, bevor du entscheidest"), never the infinitive ("Fakten vergleichen").
- Speak of people naturally: "Menschen", "wer", "alle", or the ordinary German noun. No asterisks, colons or slashes inside words.
- Typography: „ “ for quotations and ‚ ‘ inside them, ’ for the apostrophe, – with spaces for the dash (not —), new spelling (dass, muss,
  Einfluss), ordinary spaces only.
- Quotations: translate the whole passage faithfully, on one line unless the English has line breaks, in a register that suits the author.
  Compare the sense with a known German translation where there is one. Its exact words may be used only if it is in the public domain.
  Watch old idioms, false friends, irony, verb tenses and measures.
- Quiz: keep the three options in the English order. Give them similar lengths, with no full stop. The right one must not stand out.
- `sourceCitation`: the German title from the glossary, all numbers kept, translators' names and source names unchanged.
- Titles: follow the title rule and the table in the glossary. No other list of doubtful titles is needed.
- First written in German, so leave `sourceQuote` out: `capital-volume-1`, `communist-manifesto`, `on-war`, `condition-working-class`,
  `dream-psychology`, `happiness-hilty`, `critique-pure-reason`, `thus-spake-zarathustra`, `wisdom-of-life-schopenhauer`,
  `fundamental-principles-morals`, `beyond-good-and-evil`, `faust-part-one`, `popular-lectures-scientific-subjects-2`,
  `roscher-political-economy`, `socialism-utopian-scientific`, `art-of-controversy`, `counsels-and-maxims`. Where the explanation uses one of
  the author's own terms, use his German word.
- `origin-of-species-019`, `deepDive`: "geographic similarity" means nearness, so write "geografische Nähe".
- Mistakes in the English go into `handoff/german-english-errors.md`, one row each. Never correct the English.

## Do not touch

The English decks, `catalog.json`, `decks/it`, `decks/es`, `decks/fr`, `tools/`, `app/`, `AGENT_NOTES.md`, and any file with "fr" or "french"
in its name. Do not create `decks/de/index.json`. Add no book that is not in `catalog.json`: Crime and Punishment, The Time Machine, Keynes
and Wells's Short History of the World stay out until 1 January 2027.

## Before the chat is full

Finish and push the book under way, then report in under ten lines: start and end time, books done, books left, next book, and what stopped
you.
