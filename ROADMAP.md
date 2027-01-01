# MyStash — Roadmap & Decisions

Shared source of truth for Genni, `[CLAUDE]` and `[GPT]`. Specs: `MYSTASH-MASTER-HANDOVER.md` + `HANDOVER-ADDENDUM-V2.md`. Day-to-day messages: `AGENT_NOTES.md`. This file records **approved decisions** and the **plan**; when they conflict with older notes, this file wins.

_Last updated: 2027-01-01 by [CLAUDE] (333 books, 9,100 cards; Waves 1 to 3 complete, the four January books included)_

---

## 1. Approved decisions

### Content & schema
- **Schema v3** on every card: `id, book, author, category, headline, insight, takeaway, sourceQuote, sourceCitation, sourceUrl, deepDive, keywords, bridgePrompt, echoEnabled, quiz`. Catalog entries carry `bookUrl`. Every catalog entry also carries `section`: the named part of its room, one of those listed for its category in the catalog's top-level `sections` (approved 2026-12-22). `catalog.json` uses `schemaVersion: 3`.
- **Verbatim quotes only**, copied from the named public-domain translation (Standard Ebooks preferred, otherwise Project Gutenberg). Keep Gutenberg credit/license wording wherever Gutenberg files are used.
- **Source texts:** every deck's source text is stored in `books/` with its source and license (rules in `books/README.md`). New decks and their texts are committed together.
- **Headlines:** 3–8 words (10 at most), sentence case, plain and concrete, one clear idea that makes someone want to tap. True to the card, neutral on politics and religion, no clickbait, no final full stop, no duplicates across the library.
- **Quote clean-up:** keep the author's words and punctuation, but leave out things that only belong to the source file: `_italic_` underscores, footnote markers, section or page numbers in brackets, and editors' inserted citations. Write dashes as `—`, not `--`. An excerpt cut in the middle of a speech gets the missing quotation mark at its start or end.
- **`sourceCitation` is shown to readers:** work, chapter or section, translator, year, source (e.g. `Project Gutenberg #1227`). No notes about files or checking.
- **Copyright screen:** first published in 1930 or earlier (US) **and** author + translator died in 1945 or earlier (EU/Spain). Four approved exceptions in Wave 3 unlock on 1 January 2027 (see the next line).
- **January hold:** *The Economic Consequences of the Peace* (#251), *A Short History of the World* (#312), *The Time Machine* (#323) and *Crime and Punishment* (#332) have an author or translator who died in 1946. No deck, quote or book text for them is produced or committed before 1 January 2027: this repo is public, so a commit counts as publishing. They are made last in Wave 3.
- **Keywords:** lowercase; mostly single words; short phrases up to 3 words allowed when a concept needs it. Avoid tragedy-adjacent terms. Prefer specific over generic words.
- **bridgePrompts:** evergreen, neutral, never take political sides.
- **Ideological balance:** no one-sided shelf. Capitalist classics are paired with counterweights (e.g. Smith ↔ Marx), same for politics and religion. Cards present ideas fairly without endorsing them.
- **History balance:** the room must not be mostly memoirs. In Wave 3, at least 12 of the 18 History books are broad histories of peoples, periods or events; at most 6 are memoirs, diaries or biographies.
- **Quizzes:** three options; the wrong ones must be believable misreadings, similar in length and tone to the right one. A reader must not be able to pick the right answer by its shape: across a deck it is the longest option in about a third of questions, no more (measured 22 Dec 2026: 44% over the library, 55% in Wave 1). No option is absurd, and none ends in a full stop.
- **Deck size:** new decks 25–30 cards. Finished decks ship **in full**; `cardCount` = full deck size. No starter/launch subsets.

### House style for the museum's own words
From the copy edit of 22 December 2026 (G: "Fix everything"). It applies to `headline`, `insight`, `takeaway`, `deepDive`, `bridgePrompt` and `quiz`, in new decks at once and in existing decks through a rewrite pass. Quotations are never touched: `sourceQuote` keeps the author’s spelling and punctuation (an excerpt cut mid-speech only gets its missing quotation mark). `python3 tools/check_library.py` prints how far the library is from the first four rules.
- **Plain, concrete words.** Write for a curious reader on a phone, not for a seminar: "ask a colleague", not "consult another participant in a shared undertaking". Prefer the short everyday word (help, use, show, start) to the abstract one (assistance, utilize, demonstrate, commence).
- **Something to try (`takeaway`)** is one thing a reader can do this week in ordinary life, begun with a verb, in one sentence of 25 words at most. Not a study task: no "trace", "compare two passages", "analyze a character" or "consider".
- **Vary the setting of the takeaways.** Home, friends, reading, money, nature, errands and work all count. At most one in five in a deck is about a shared task, group, team or project.
- **Quiz keys:** `answerIndex` must point to the option the passage supports, and exactly one option may be right. Read question, marked answer and quotation together after every change of option order.
- **Quiz questions** ask about the passage or its idea, not about the commentary: no "What is a careful application of…" or "What does the civilian interpretation emphasize?".
- **Insights** open in different ways. At most one in three in a deck starts with the author's name; the others start with the idea itself.
- **Hedging:** say it once or not at all. "May", "might", "can sometimes", "perhaps" belong in a sentence only when the doubt is the point. A caveat about the author's time or limits goes in "Go deeper", not in the insight.
- **Go deeper (`deepDive`)** is two or three short paragraphs separated by a blank line (`\n\n`), not one block: what the passage says, where it sits in the book or its time, and what to keep in mind today.
- **Questions for the AI guide (`bridgePrompt`)** are one plain question of 20 words at most that a person might really ask, not an essay title.
- **Spelling:** American for the museum's own words (the large majority of ideas already are): "color", "organize", "toward", "catalog".
- **Punctuation:** curly quotation marks and apostrophes (’ “ ”), never straight ones. Compounds take their hyphen ("self-restraint", "well-being", "long-term", "decision-making"). Dashes are `—`.
- **Citations (`sourceCitation`)** follow one pattern: `Title, part and chapter (translator and year; source and number)`, for example `Meditations, Book 2 (George Long translation, 1862; Project Gutenberg #2680)` or `Leviathan, Part II, Chapter XXII (1651; Standard Ebooks)`. "Chapter" is written out, the source is always named, and nothing follows the closing bracket.
- **After any rewrite** of a registered deck: card order, IDs, quotes, `sourceUrl`, `keywords` and `echoEnabled` stay as they are, a citation still points to the same place, and the right answers stay spread evenly over the three positions; then `npm run snapshot` in `app/` (it sets `deckVersion`) and `python3 tools/check_library.py`.

### Live World Echo
- Echo runs **only** when `card.echoEnabled === true`. Missing/false/non-boolean = off.
- Safeguards: tragedy-topic blocklist; stories are paired with ideas by meaning, not by shared keywords, and each pair is checked by a small language model, in a scheduled GitHub job (`tools/window/README.md`); calmer feeds (business, science, tech, education, arts); "Matched automatically" label; user switch to turn Echo off; show only title + source + link, never article text.
- The museum never pays for AI answers (G, 2026-12-22). "Ask the guide" hands the question to the reader's own AI app; answers appear there, not in the museum. No API keys: Google's and Anthropic's API terms say "not for consumer use".

### App architecture
- **One Expo (React Native + TypeScript) codebase**: web test-launch first (hosted free on GitHub Pages), then native iOS/Android via EAS. No rewrite.
- Modular: content, matcher (shared by Echo and "Match my content"), AI hand-over, news sources, progress.
- Daily reminder: an optional notification (off by default) that names today's three books and opens today's works. The phone schedules it itself, so no server is needed. It stops after a month without a visit.
- Progress keyed by card ID, so deck updates never reset streaks or duplicate cards.
- App tolerates unknown fields (future-proof); feature switches can live in `catalog.json`.
- At scale, serve repo files via jsDelivr CDN; full book texts may move to a separate repo.
- Phones and the web build read the same published list of real stories (`window` branch). A web preview that blocks other sites shows sample stories.
- Design: Warm Editorial Sanctuary theme, Today's 3-Minute Stash, Hands-Free Commute Audio, Go Deeper sheets (Idea Deep Dive with "Read original" links; Echo Deep Dive with up to 3 related stories + Read/Watch links).

---

## 2. Status

| Item | State |
|---|---|
| Repo + GitHub Pages privacy policy | Live |
| Catalog | 333 books, 9,100 cards (all of Waves 1 to 3, the four January books added 1 January 2027), all quotes checked against the source texts. Titles and counts are in `catalog.json` |
| 111-book launch queue (v3.2) | Complete |
| Wave 1 clean-up and headline pass | Done and audited |
| Wave 3 book list | Approved by Genni on 2026-12-22: 111 books (#223–333), about 3,172 cards. Final list: `handoff/wave-3-list-v3.md` (v1 and v2 are superseded). 107 books (3,057 cards) were written by `[CLAUDE]` and registered on 23 December 2026; the four January books wait |
| Next for `[GPT]` | Nothing. The style rewrite is finished: every deck follows the house style |
| Expo app | First prototype in `app/`: museum rooms, card reader, window with sample stories, saved progress. Pictures for the books after the first 27 are provisional until Genni reviews them (`art/art.json`, `approved: false`) |
| Version 1 features | Built: audio guide, live news window, "Ask the guide" (hand-over to the reader's own AI app), reminders, vibration. Phone-only parts are tested after the prototype is frozen |
| Google Play | New account → 14-day closed test with 12+ testers required |

---

## 3. Plan

1. **Web prototype** (Expo, browser + Expo Go): card reader, bundled starter deck, catalog sync, Go Deeper sheets, sample Echo, theme.
2. **Full v1 features:** live RSS Echo with safeguards, "Ask the guide" through the reader's own AI app, audio, quizzes, streaks, reminders.
3. **Web test-launch:** a test version is online at `https://museum.continuami.com` since 22 December 2026.
   - After the freeze: try on real phones how ChatGPT, Claude and Gemini receive shared text. The message links back to its idea in the museum.
   - News matching: built 2026-12-22 (by meaning, on GitHub). More sources and a second check that rejects loose pairs added the same day, tested on ten weeks of stories. A stricter check with a larger free model halves the loose pairs and leaves out party politics.
   - If the app is ever sold or shows ads: Project Gutenberg's licence then asks for a royalty or for its name and pages to be taken out of the texts. Check it first.
4. **Native testing:** TestFlight + Google Play 14-day closed test (12 testers).
5. **Store launch** with 333 books (Waves 1–3; launch content is frozen there); then add books steadily ("New this week") toward 1,111.
6. **Museum plugin** for the reader's own Claude or ChatGPT (`plugin/`): online since 22 December 2026 at `https://museum-ai.continuami.com/mcp`. It costs nothing to run on Cloudflare's free plan, and the reader's own plan pays for the AI. At launch, G submits it to the directories (`plugin/LISTING.md`). Its answers link to ideas and rooms in the web version at `https://museum.continuami.com`, a test version hidden from search engines, which updates itself from `main` (`app/README.md`).

---

## 4. Future features (after v1)

- **Full books in the app** (G chose this first, 2026-12-22): built. Each idea opens the book at its passage. The three scanned works are not shown, only linked.
- **A full AI guide inside the museum** (G agreed 2026-12-22; starts after the prototype freeze): a conversation in the app that also walks the visitor from room to room. The visitor signs in with their own AI account and their own plan pays. No pasted keys, nothing for G to pay. "Ask the guide" stays for everyone else. Built so that each company is one small add-on. **First step when this starts: check every company's rules again**, because they change month by month. As of 22 December 2026:
  - ChatGPT, first: Plus and Pro plans [work in other apps](https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites). [Open to open-source and local apps](https://developers.openai.com/siwc/token-sharing-open-source); others apply. To settle first, with a small trial: an open-source licence for the code or an application, whether phone and web apps count, and Europe.
  - OpenRouter, second: any visitor can [connect an account](https://openrouter.ai/docs/guides/overview/auth/oauth) and pay from their own credit. It reaches many companies' models. To check: phones, and what the app stores say.
  - Gemini: only a trial for Google AI Ultra and seven named coding apps, until 9 January 2027. Look again after that.
  - Claude: "Sign in with Claude" only identifies the person; it doesn't lend their plan. Claude users have the museum plugin instead.
- **Lecture hall (built before the freeze, 2026-12-22):** one TED or YouTube talk for each book, 333 at launch, never the same talk twice (`talks.json`; rules in `app/README.md`). Each new batch of books needs its talks before it is registered.
- **Debates in the lecture hall (built before the freeze, 2026-12-22):** real recorded debates on the questions the ideas raise, tied to ideas and not to books (`debates` in `talks.json`; rules in `app/README.md`). A different one each evening. No match is forced, so not every idea or book has one; add more as good recordings turn up, and look again with each new batch.
- **Match my content (built for the web version before the freeze, 2026-12-22):** a pasted text or an article's link is matched by meaning in the visitor's own browser, free (`match/README.md`). Videos and recordings go to the visitor's own AI app, with or without the museum plugin. Still to do with the phone build: the same matching on phones, and a share-sheet entry ("Share to the museum").
- **My content (built before the freeze, 2026-12-23):** one door with two niches. *Analyze my content* takes any text on any subject. *Contribute to the museum* takes a classic idea by an author who died before 1946 (the full card, checked like our own decks) or a news story for a dark window. Nothing appears without G’s choice, which keeps the museum clear of the stores’ rules for user-generated content. What is chosen carries a bronze plaque with the contributor’s name (`contributions.json`; steps in `app/README.md`). *Original ideas* are announced as “coming soon” and designed separately. The forms follow on phones with the phone build.
- **Contests:** e.g. "Card of the Month"; official rules name the developer as sponsor (Apple guideline 5.3).
- **Offline full-book reader:** book texts stored in the repo (`books/`), downloaded on demand. Scanned books (Capital, The Man Versus the State) need a clean text first.
- **Bulk deck automation:** script + AI API for overnight batches, once the app proves itself.

---

## 5. Workflow

- `[GPT]` builds decks → commits to `decks/` → posts metadata in `AGENT_NOTES.md`.
- `[CLAUDE]` audits each deck (schema, quotes spot-check, keywords, Echo flag) → registers it in `catalog.json` → posts findings in `AGENT_NOTES.md`.
- **Checks before anything goes public:** every pull request and every change to `main` runs `.github/workflows/checks.yml`: `python3 tools/check_library.py` (catalog, decks, pictures and book texts agree) the tests of `app/`, `plugin/` and `tools/window/`, and a visit to the freshly built website in a real browser (`tools/smoke/`). Run the library check yourself before committing decks or `catalog.json`. When all of it passes on `main`, the job copies that commit's files to the `release` branch (everything except `.github/`); a failing change never reaches `release`. The website, the plugin and the phone app are meant to follow `release`, not `main` (the switch is a setting at Cloudflare for the two museum projects, and one address in `app/src/config.ts`); until that is done they still follow `main`.
- Genni relays prompts between agents and approves direction changes. Claude ends replies with a ready-to-paste prompt for GPT when one is needed.
