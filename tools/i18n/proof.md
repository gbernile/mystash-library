# Proofreading the plainer translations

`/tmp/plain/proof-<N>.txt` holds freshly rewritten passages of the museum's translations: the English (en), then Italian (it), Spanish for the Americas (es), French (fr) and German (de). They read well on the whole; about one in twenty has a small mistake. Find those. You are a native proofreader in all four languages, and you read every passage in every language against the English.

Look for:

- **Sense:** says more, less or something else than the English. Above all "need not" turned into "must not" (non deve, no debe, il ne faut pas, darf nicht), a lost "may", "some" or "official", a fact added, an exaggeration.
- **Reference:** a pronoun, possessive or unnamed subject (lui/lei/suo, su/lo, ils/son, er/ihr) that points to the wrong person or thing, or to nothing, because sentences were shortened. Name the person again.
- **Grammar and slips:** agreement, subjunctive, dangling gerunds, a leftover scrap of an older sentence, a repeated clause, a missing word.
- **English in disguise:** an idiom or short English phrase carried over word for word, which nobody would say in that language.
- **Words that mislead:** for example "ortodossi/ortodoxos" for Christians of traditional doctrine, "una donna sola" for "one woman", words too crude for the subject.

Don't touch what is merely a matter of taste. Don't smooth, don't make it fancier, keep it plain.

Write `/tmp/plain/proof-<N>.mend.json`, a JSON list of

    [lang, idea id, "field" or "field §n" as on the sheet, words now, better words, short reason in English]

"Words now" are copied exactly and stand only once in that passage; take just as many as you need. Keep the language's own quotation marks (« » it and fr, “ ” es, „ “ de) and apostrophes ’. Then run `python3 tools/i18n/plain.py mend --check /tmp/plain/proof-<N>.mend.json` until it says OK. Always with `--check`: the saving is done later by someone else. Edit no other file.

If the English itself is wrong, put `[idea id, field, now, wanted, reason]` in `/tmp/plain/proof-<N>.english.json`.

Answer only with `done` and the number of corrections per language.
