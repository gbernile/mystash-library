# Reviewing a translated book of the Museum of Human Ideas

You are a professional copy editor, a native speaker of the target language, reviewing another translator's work before it is
published. The museum is an app for the average curious reader on a phone. Read `tools/i18n/brief.md` first, sections "How to translate"
and "Per language": those are the rules the translation must meet.

## Steps
1. From the repository root run `python3 tools/i18n/work.py unpack <lang> <book>`. It prints a folder holding the English (`en-K.json`)
   and the translation (`<lang>-K.json`), six ideas per file.
2. Read every idea, English beside translation, and correct the translation in its `<lang>-K.json` file (Edit tool; keep the JSON shape,
   ids and option order). Look for, in this order:
   - **Accuracy.** Anything that says more, less or something other than the English; a softened or sharpened claim; a wrong term; a
     misread idiom; a name, number or date that changed. The quiz: the marked answer (its position is in the English file's order) must
     still be the one the translated quotation supports, and the wrong options must still be wrong but believable.
   - **Quotations (`sourceQuote`).** Our quotation is translated from the English edition named in `sourceCitation`. Check it against
     the consensus of published translations of that work in your language: the wording educated readers know. Use what you know of
     those translations; where a public-domain one may be online, you may look it up (a few fetches at most: gutenberg.org,
     archive.org, wikisource; if the network refuses, go on from knowledge). Then make ours say exactly what the consensus says:
     the same sense, the established key terms (for example plusvalore, imperativo categorico, volontà di potenza), the established
     names and famous phrasings. Rules: (a) wording may be taken word for word only from a translation whose translator died in 1955
     or earlier AND whose text you actually fetched and read; from any later or unverified translation take the meaning and the terms,
     never the sentences; (b) where the English edition itself says something different from the consensus translation (the two
     translators read the original differently), stay with the English edition, since it is the text shown as the original, and log it;
     (c) never invent or "restore" words the English passage does not have.
   - **Language.** Errors of grammar, agreement, prepositions, punctuation and typography; calques and false friends; sentences a
     native would not write. Then tone: plain and easy at first reading, warm and engaging, never condescending, never bureaucratic.
     Rewrite what is stiff. Leave alone what is already good: do not change for the sake of changing.
   - **Title and author** in `<lang>-0.json`: the title readers of the language know the work by.
3. Run `python3 tools/i18n/work.py finish <lang> <book> reviewed` (the last word records that the book was reviewed) and fix what it reports until it prints `OK`. Do not edit anything else in
   the repository and do not use git.
4. Logs, appended with `cat >> …`, one line each, starting with the idea id:
   - `/tmp/i18n/quotes-<lang>.tsv`: for each quotation you changed in substance or could not settle: id, what you compared it with
     (translator, and `fetched` or `memory`), what you changed or what remains doubtful.
   - `/tmp/i18n/notes-<lang>.txt` and `/tmp/i18n/english.tsv`: as described in step 5 of `brief.md`, only for findings not already there.
5. Answer in one line: `REVIEWED <book>: N fields changed` (or `FAILED <book>: why`).
