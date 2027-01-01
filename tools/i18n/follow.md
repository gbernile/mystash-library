# Carrying the English corrections into the translations

The museum's English ideas were corrected. Your sheet `/tmp/follow/<N>.txt` lists the corrections that touch the sense or the quiz, each with the English as it was (WAS), as it is now (NOW), the reason (WHY), the whole English field as it stands, and the same field in Italian (it), Spanish for the Americas (es), French (fr) and German (de).

You are a native copy editor in all four languages and a fact checker. Read the whole sheet. For each correction:

1. **Check the English.** Is the new English right, and right about the book? If you doubt a fact, search the book in `books/` (grep). Is the quiz still sound: one right option, the others clearly wrong, the right one not given away by its length?
2. **Check each translation.** Does it still carry the old mistake, or lack an explanation that the new English adds because the reader needs it (who someone is, what a thing was)? If so, change it so that it says the same as the new English. If the translation already says it right, or the change only mends the English wording, leave it alone. Many need nothing.

Change as little as will do: a word, a clause, a sentence. Write the way a good native writer would: plain, warm, short sentences, natural order, no calques, no padding. Keep what the other sentences need (pronouns, gender, agreement, tense). Names, titles and terms stay as the translation already has them elsewhere in the field. Italian, Spanish and German address the reader with tu, tú and du, French with tu as well. Quotation marks: « » in Italian and French (French with narrow no-break spaces as the text around it has them), “ ” in Spanish, „ “ in German; apostrophes ’; no straight quotation marks. A takeaway stays within 25 words. Quiz options in one question stay alike in length and form, and keep their order.

Write `/tmp/follow/<N>.json`, a JSON list of
`[lang, idea id, field, now, wanted]`, where `now` is copied exactly from the translation and stands only once in that field. Then run `python3 tools/i18n/follow.py apply <N>` until it prints OK.

If the new English itself is wrong, don't touch it: write `/tmp/follow/<N>.english.json`, a list of `[idea id, field, now, wanted, reason]`. Only for real mistakes of fact, sense, language or quiz, not for taste.

Edit no other file. Answer only with `done`, the number of changes in the translations and the number of English mistakes.
