# MyStash — Roadmap & Decisions

Shared source of truth for Genni, `[CLAUDE]` and `[GPT]`. Specs: `MYSTASH-MASTER-HANDOVER.md` + `HANDOVER-ADDENDUM-V2.md`. Day-to-day messages: `AGENT_NOTES.md`. This file records **approved decisions** and the **plan**; when they conflict with older notes, this file wins.

_Last updated: 2026-12-22 by [CLAUDE] (batch #28–37 registered, 1090 cards)_

---

## 1. Approved decisions

### Content & schema
- **Schema v3** on every card: `id, book, author, category, headline, insight, takeaway, sourceQuote, sourceCitation, sourceUrl, deepDive, keywords, bridgePrompt, echoEnabled, quiz`. Catalog entries carry `bookUrl`. `catalog.json` uses `schemaVersion: 3`.
- **Verbatim quotes only**, copied from the named public-domain translation (Standard Ebooks preferred, otherwise Project Gutenberg). Keep Gutenberg credit/license wording wherever Gutenberg files are used.
- **Source texts:** every deck's source text is stored in `books/` with its source and license (rules in `books/README.md`). New decks and their texts are committed together.
- **Copyright screen:** first published in 1930 or earlier (US) **and** author + translator died in 1945 or earlier (EU/Spain).
- **Keywords:** lowercase; mostly single words; short phrases up to 3 words allowed when a concept needs it. Avoid tragedy-adjacent terms. Prefer specific over generic words.
- **bridgePrompts:** evergreen, neutral, never take political sides.
- **Ideological balance:** no one-sided shelf. Capitalist classics are paired with counterweights (e.g. Smith ↔ Marx), same for politics and religion. Cards present ideas fairly without endorsing them.
- **Deck size:** new decks 25–30 cards. Finished decks ship **in full**; `cardCount` = full deck size. No starter/launch subsets.

### Live World Echo
- Echo runs **only** when `card.echoEnabled === true`. Missing/false/non-boolean = off (RSS and BYOK alike).
- Safeguards: tragedy-topic blocklist; require 2+ keyword hits or a phrase hit; calmer feeds (business, science, tech, education); "Matched automatically" label; user switch to turn Echo off; show only title + source + link, never article text.
- BYOK AI output is labelled AI-generated and prompted to stay neutral and descriptive.

### App architecture
- **One Expo (React Native + TypeScript) codebase**: web test-launch first (hosted free on GitHub Pages), then native iOS/Android via EAS. No rewrite.
- Modular: content, matcher (shared by Echo and "Match my content"), AI provider (BYOK), news sources, progress.
- Progress keyed by card ID, so deck updates never reset streaks or duplicate cards.
- App tolerates unknown fields (future-proof); feature switches can live in `catalog.json`.
- At scale, serve repo files via jsDelivr CDN; full book texts may move to a separate repo.
- Web build can't read RSS (browser CORS): web testers see sample stories; live Echo is tested in the phone app (Expo Go → TestFlight / Play closed test).
- Design: Warm Editorial Sanctuary theme, Today's 3-Minute Stash, Hands-Free Commute Audio, Go Deeper sheets (Idea Deep Dive with "Read original" links; Echo Deep Dive with up to 3 related stories + Read/Watch links).

---

## 2. Status

| Item | State |
|---|---|
| Repo + GitHub Pages privacy policy | Live |
| Catalog | 37 books, 1090 cards: Meditations 75 · Art of War 61 (Calthrop) · Enchiridion 43 · Self-Reliance 26 · Walden 30 · On the Shortness of Life 25 · How to Live on 24 Hours a Day 25 · The Prince 30 · The New State 30 · Tao Te Ching 30 · The Wealth of Nations 30 · Capital Vol. I 25 · Aesop's Fables 25 · South 26 · On the Origin of Species 25 · Mutual Aid 27 · Franklin's Autobiography 28 · Extraordinary Popular Delusions 26 · Bacon's Essays 25 · Analects 25 · Discourses on Livy 25 · The Federalist Papers 25 · Democracy in America 25 · Peloponnesian War 26 · Newer Ideals of Peace 28 · Chemical History of a Candle 26 · Talks to Teachers 30 · The Prophet 29 · Confessions 29 · Age of Reason 28 · Economic Sophisms 27 · What Is Property? 26 · On Liberty 25 · Communist Manifesto 25 · Man Versus the State 25 · Art of Money Getting 25 · Leisure Class 29 |
| 111-book launch queue (v3.2, ~3,254 cards) | Approved — in `AGENT_NOTES.md` (v3.2 swapped six tail titles for Epicurus, Bhagavad Gita, Plato's Apology, the Odyssey, Zhuangzi and The Kybalion) |
| Next decks | Batch #38–47 (awaiting G's go-ahead): Douglass Narrative, As a Man Thinketh, Flatland, On War, Nicomachean Ethics, A Christmas Carol, Self Help, Plutarch's Lives, Discourse on the Method, Humbugs of the World |
| Expo app | Not started — begins after Claude usage reset |
| Google Play | New account → 14-day closed test with 12+ testers required |

---

## 3. Plan

1. **Web prototype** (Expo, browser + Expo Go): card reader, bundled starter deck, catalog sync, Go Deeper sheets, sample Echo, theme.
2. **Full v1 features:** live RSS Echo with safeguards, BYOK AI (Gemini free tier first, Test Connection), audio, quizzes, streaks, reminders.
3. **Web test-launch** on GitHub Pages.
4. **Native testing:** TestFlight + Google Play 14-day closed test (12 testers).
5. **Store launch** with 111 books; then add books steadily ("New this week") toward 1,111.

---

## 4. Future features (after v1)

- **Match my content:** user shares text/link (free, on-device matcher) or audio/video (via BYOK AI) → app suggests matching cards. Share-sheet entry ("Share to MyStash").
- **Community cards:** in-app submission (form/email, no server) → Genni curates → `[GPT]` formats → ships in updates with `contributor` credit. Curated-only publishing avoids live-UGC moderation rules.
- **Contests:** e.g. "Card of the Month"; official rules name the developer as sponsor (Apple guideline 5.3).
- **Offline full-book reader:** book texts stored in the repo (`books/`), downloaded on demand. Scanned books (Capital, The Man Versus the State) need a clean text first.
- **Bulk deck automation:** script + AI API for overnight batches, once the app proves itself.

---

## 5. Workflow

- `[GPT]` builds decks → commits to `decks/` → posts metadata in `AGENT_NOTES.md`.
- `[CLAUDE]` audits each deck (schema, quotes spot-check, keywords, Echo flag) → registers it in `catalog.json` → posts findings in `AGENT_NOTES.md`.
- Genni relays prompts between agents and approves direction changes. Claude ends replies with a ready-to-paste prompt for GPT when one is needed.
