Continue the French translation of the Museum of Human Ideas. Repository gbernile/mystash-library, branch gpt/french. Read and write only on that branch. No pull request.

STEP 1: Save everything below as handoff/french-run.md and commit it, so later chats can start from it.

STEP 2: Corrections, if not done yet (one commit):
- meditations-014, sourceQuote: "daemon" is "génie", not "démon" (both places). Leave "démons" where the text means evil spirits.
- wealth-of-nations-002, sourceQuote: "self-love" is "égoïsme", not "amour-propre".
- Headlines: where the English headline is an instruction, use the tu imperative ("Compare les faits avant de décider"), not the infinitive. Fix art-of-war and any others in the finished books.

STEP 3: Do as many books as you can. Skip every book with a file in decks/fr, take the next in catalog.json order (now on-liberty), and don't wait for me between books.

SAVE CONTEXT, this is what stops you
- Start a NEW subagent for every book and close it when the book is done. Never give one subagent a second book. Run 3 at a time.
- Use another new subagent for each second reading.
- Subagents read the English and write the French file themselves. They return one line: book, ideas, corrections, doubts. Never print book text, file contents or script output in this chat.
- The main chat only assigns books, runs the checker and commits, after every 5 books at most.

RULES FOR EVERY SUBAGENT
- Read tools/i18n/brief.md ("How to translate" and "Per language", fr), handoff/i18n-glossary-fr.md, and decks/fr/self-reliance.json as the format model. Keep "reviewed": false.
- Plain, warm, natural French, "tu", never condescending, adding and dropping nothing. tu imperative in headlines that instruct. Watch verb tenses in quotations, old idioms, measures and titles. Avoid calques such as « questionner » for "challenge".
- Second reading: every quotation and quiz in full beside the English, plus one idea in five. A real mistake in the sample means reading the whole book.
- The checking script on the branch must pass. Add recurring names and titles to the glossary.
- Written in French, so leave out sourceQuote: discourse-on-method, science-and-hypothesis, essays-montaigne, harmonies-political-economy, candide, radio-active-substances, the-crowd, laughter-bergson, reflections-moral-maxims, life-fly, conquest-of-bread.
- Don't touch the English decks, catalog.json, decks/it, decks/es, tools/, app/ or AGENT_NOTES.md. Don't create decks/fr/index.json. Add no book that is not in catalog.json: Crime and Punishment, The Time Machine, Keynes and Wells's Short History of the World stay out until 1 January 2027.

BEFORE THE CHAT IS FULL: finish the books under way, commit, and report in under 15 lines: start and end time, books done, books left, next book, doubts, mistakes noticed in the English.
