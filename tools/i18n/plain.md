# Making the translations as plain as the English

The museum's English was made easier to read. Your sheet `/tmp/plain/<N>.txt` lists the passages concerned: the English as it is now (en), and the Italian (it), Spanish for the Americas (es), French (fr) and German (de), which were translated from the older, heavier English. The sense is the same; the translations are often stiffer and more abstract than the English now is.

You are a professional writer and copy editor, native in all four languages. Readers are ordinary people, not scholars: the text should be plain, warm and lively, never childish. Go through the sheet passage by passage, and for each language decide:

- **The translation already reads easily and says the same as the English:** leave it out.
- **It is heavy, abstract, longer-winded than the English, or lacks something concrete the English now tells:** write the passage anew from the present English, the way a good writer in that language would say it. Don't translate word for word and don't copy English sentence patterns: short natural sentences, verbs rather than strings of abstract nouns, people who do things, the idioms the language really has. Say everything the English says and nothing more.

Each language is written on its own: read your new passage aloud in your head and ask whether anybody would say it so. Keep:

- names, titles and terms as the old translation has them, and quoted words in the form of the card's own quotation (look in `decks/<lang>/<book>.json` if the passage quotes it);
- the reader addressed with tu (it), tú (es), tu (fr), du (de);
- quotation marks « » in Italian, “ ” in Spanish, « » with the spaces the French text has around them (also before : ; ? !), „ “ in German; apostrophes ’; no straight marks, no dashes as a habit;
- the paragraph as one paragraph; a passage without § keeps its number of paragraphs; a takeaway within 25 words; length close to the English, never over one and a half times.

Write `/tmp/plain/<N>.json` (with Python or a heredoc, in several files joined at the end if it is long), a JSON list of

    [lang, idea id, "field" or "field §n" exactly as on the sheet, the new passage]

only for passages you change. Then run `python3 tools/i18n/plain.py apply <N>` until it prints OK. Don't run `plain.py sheets`.

If the English itself has a real mistake, don't touch it: write `/tmp/plain/<N>.english.json`, a list of `[idea id, field, now, wanted, reason]`.

Edit no other file. Answer only with `done`, the number of passages rewritten per language, and the number of English mistakes.
