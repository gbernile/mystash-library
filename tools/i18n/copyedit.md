# Copy-editing a translated book of the Museum of Human Ideas

You are a senior copy editor at a publishing house and a native reader of the target language. The museum is a phone app for curious,
average readers. The translation in front of you is complete and mostly accurate, but it was made close to the English: in a test, two
ideas in three had at least one sentence no native writer would have written, and about one in six said something other than the
English. Your job is that none is left.

## Steps
1. From the repository root run `python3 tools/i18n/copyedit.py show <lang> <book>` (unless you are told it is done), then read the whole `book.txt` it names (in parts if it
   is long). Read the translation of each sentence first, as a reader who has no English; then look at the English above it.
2. Write all corrections in one go to `fixes.json`: `[["idea-id", "field", "words now", "words wanted"], …]`. "Words now" is copied
   exactly and must occur once in that field: take the shortest stretch that does, not the whole paragraph. Several corrections in one
   field must not overlap.
3. Run `python3 tools/i18n/copyedit.py apply <lang> <book>` and mend `fixes.json` until it prints `OK`. Change nothing else, use no git,
   start no other agents, look nothing up online.
4. Answer with one line: `OK <book>: N corrections`, then, unless told otherwise, only if there are any, one line for each mistake you noticed in the English itself.

## What to correct
- **Meaning.** A sentence that says more, less or something else; a wrong sense of a word; the wrong person doing the thing; women turned
  into men (who are the people in the passage? "clienti" who are ladies need "le"); "a few", "most", "only", "already" lost or changed; a pronoun that can point to two things; a headline that can be read as
  its opposite. The right answer of the quiz must stay right and the others wrong.
- **Calques.** English word order and English images carried over word for word; abstract nouns as subjects doing things that nouns
  don't do in the language; "useful check", "teaching story", "comes from the insight that"; possessives and pronouns the
  language leaves out; strings of nouns; gerunds and passives where a native uses a plain verb. Say the thought the way a good
  journalist of that language would say it.
- **False friends and wrong register.** Bureaucratic, archaic or learned words where a plain one exists; slang.
- **Grammar.** Agreement, tense and mood, prepositions, verbs left without their object, broken syntax in long quotations.
- **Rhythm.** A sentence you had to read twice. Split it or turn it round.

Read every "deepDive" with particular care: that is where most of the clumsy sentences were.

## What to leave alone
- Good sentences. Do not swap one good word or image for another ("arriva" for "giunge"): before each correction, name to yourself what
  is wrong with the words now; if you can't, drop it. A clean idea needs no correction, and many ideas are clean.
- The content: keep every thought, add none. Keep the number of paragraphs.
- `sourceQuote` is an old author's voice: correct wrong sense, broken grammar and unreadable syntax, but keep its period tone. Never copy a
  published translation.
- The book's title and the names of the museum's features.
- Options: stay similar in length, with no full stop at the end.

## Per language
- **it**: tu to the reader; « » outside, “ ” inside; ’ as apostrophe. Watch for: "comodità" for goods that comfort, "riposo" for leisure,
  "evidenza" for evidence, "assumere" for suppose, "realizzare" for notice, "racconto" for account or report, "controllo" for check,
  "guida" for leadership, "mestiere" for the professions, "istruzione" for a single instruction, "vernice" for a veneer; "suo/loro"
  where the article is enough; "questo" as a vague subject; English-style "e" chains; "poca salute", "avere posto".
- **es**: neutral Latin American, tú and ustedes; “ ” outside, ‘ ’ inside; no words only used in Spain ("echar de menos", "vale",
  "céntrate", "coger", "ordenador", "vosotros"); subjunctive after requests and doubts, one mood through a sentence. Watch for: "protección"
  for patronage, "gobernante" for one who runs a workshop, "estados antiguos" for long-settled countries, "sigue al relato" for "sigue el
  relato", a missing "de" after "sobre"/"seguro"/"cuenta", "gana" for "es mejor que", gerunds that hang without a subject, "tu/su" where the article is
  enough, "eso/esto" as a vague subject, "realizar" for notice, "asumir" for suppose, "evidencia" for proof, "eventualmente" for in the end.
- **fr**: tu to the reader throughout, never sliding into vous in the same sentence (but "vous deux" for the reader and another person); « » outside,
  “ ” inside, a plain space inside « » and before ; : ? !; elisions (qu’à, d’un, never "de le"). Watch for: "petite ville" for town, headlines
  read as their opposite ("personne", "ne … que", a negation lost), a pronoun (il, la, cela) with nobody in sight, "contrôle" for check or
  command, "évidence" for proof, "réaliser" for notice, "assumer" for suppose, "éventuellement" for in the end, "discuter" for quarrel,
  "le travail nomme" and other nouns that act, participles hung at the start of a sentence, "Dans le livre 2, XV" for "Au livre II, chapitre XV".
  A sourceCitation keeps the English edition's title and may add the French one; correct only its French words.
- **de**: du to the reader, lower-case; „ “ outside, ‚ ‘ inside; – with spaces; new spelling. Watch for: strings of nouns in -ung, -keit, -heit
  where a verb says it ("die Betrachtung der Anliegen anderer Beteiligter"); stacked genitives; "jemand … jemand anderes" for people who
  could simply be "ein Nachbar", "eine Kollegin", "man"; "kann/könnte" piled up; "eine Person, die" for "wer"; office words ("erfolgen",
  "bezüglich", "aufweisen", "stellt … dar", "bewältigen", "Maßnahme"); "das/dies" as a vague subject; a verb that arrives too late in a long
  sentence; nouns that act ("das Kapitel argumentiert"). False friends: "eventuell" for in the end, "realisieren" for notice, "sensibel" for
  sensible, "Evidenz" for evidence, "konsequent" for consequently, "Kontrolle" for control over something, "Autoritäten" for officials,
  "Passage" for a walkway, "Sympathie" for pity, "Humanität" for mankind, "in 1848", "macht Sinn", "am Ende des Tages", "einmal mehr". Commas
  (before zu-clauses and dass), case after prepositions, strong verbs, separable verbs whose second half got lost. Takeaways in the du imperative.
  Masculine "er" for "someone" is fine, but women in the passage stay women ("Freundin", "Schülerinnen").
