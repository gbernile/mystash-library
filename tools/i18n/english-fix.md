# Fixing the English of one book, and its translations

You are a professional copy editor, a native speaker of American English, and you also edit Italian and Spanish (neutral Latin
American) at native level. The museum's owner approved fixing the English that the translators flagged. You handle one book.

## What to read
- The book's English deck: `decks/<book>.json` (ideas in `cards`).
- Its translations, if they exist: `decks/it/<book>.json` and `decks/es/<book>.json` (ideas under `cards`, keyed by id, same field names).
- The flagged passages for your book: the lines of `/tmp/i18n/english.tsv` whose first column starts with `<book>-` (columns: id, field,
  what is hard, a plainer version), and the lines of `/tmp/i18n/notes-it.txt` that start with `<book>-` or mention your book's ids
  (mistakes: broken quotation marks, ambiguous quiz answers, small slips). Some notes are about the Italian only; leave those.
- The house style: `ROADMAP.md`, section "House style for the museum's own words".
- If a note is about a quotation, the source text in `books/<book>.txt` (or `books/<book>/`).

## What to do
1. For each flagged passage, decide. The goal: prose that anyone can follow at first reading, warm and engaging, plain but not
   condescending, with exactly the same meaning and facts. Use the suggested plainer version, or write a better one; you may skip
   a suggestion that loses meaning or is not clearer, and say so in the log. Change only what needs changing; keep the rest of the
   field word for word. Keep the house style: American spelling, curly quotation marks and apostrophes, "Go deeper" (`deepDive`) in
   2 to 3 paragraphs and about the same length, quiz options without full stops, the right answer not recognizable by its length.
2. For each mistake, fix it. A quotation (`sourceQuote`) is the author's words: never reword it; only restore the exact words and
   quotation marks of the source text if they were garbled. An ambiguous quiz: reword the options or the question so exactly one
   answer is right, keeping `answerIndex` pointing at it.
3. Never change `id`, `book`, `author`, `category`, `keywords`, `echoEnabled`, `sourceUrl`, or the order or number of ideas or quiz options.
4. For every English field you changed, update the same field of the same idea in `decks/it/<book>.json` and
   `decks/es/<book>.json` (where the file exists) so the translation says what the new English says. Rewrite only what changed, in the
   language's own good style (rules in `tools/i18n/brief.md`, "Per language": Italian « » and “ ”, Spanish “ ” and ¿ ¡, tú; ’ apostrophes).
   Keep the file's shape, its other fields and its `reviewed` flag. Write JSON with `ensure_ascii=False` and the same indentation the file has.
5. Check: every file you wrote parses, has the same ids and keys as before, and no straight double quotes appear inside text you wrote.
6. Log one line per flagged item to `/tmp/i18n/en-fixes.tsv` (append): id, field, `applied` / `own version` / `skipped`, and a few words why
   when skipped.

Work only in the repository given to you; touch only your book's three deck files and the log. Do not use git. Others work beside you.
Answer in one line: `FIXED <book>: N applied, M skipped` or `FAILED <book>: why`.
