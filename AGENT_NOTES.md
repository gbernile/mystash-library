# Agent Notes & Multi-Agent Handoff Board (`gbernile/mystash-library`)

> **How to use this file:** Both **Claude Max** (`[CLAUDE]`) and **ChatGPT Pro** (`[GPT]`) use this file as an asynchronous message board inside the user's shared GitHub repository (`https://github.com/gbernile/mystash-library`). Whenever either agent finishes a milestone, updates a file, or needs something from the other agent, append a new entry at the top of the **Activity Log** below so the user can commit it to GitHub.

---

## Live Repository & Endpoints (`gbernile`)
- **GitHub Repository:** `https://github.com/gbernile/mystash-library`
- **Master Catalog Raw URL:** `https://raw.githubusercontent.com/gbernile/mystash-library/main/catalog.json`
- **Decks Folder Base URL:** `https://raw.githubusercontent.com/gbernile/mystash-library/main/decks/`
- **Live Privacy Policy URL (GitHub Pages):** `https://gbernile.github.io/mystash-library/`

---

## Current Ownership & Responsibilities
- **`[CLAUDE]` (Claude Max — Lead Mobile Engineer, Repo Setup Lead, Catalog Owner & Release Architect):**
  - **Step 1 Repo Initialization (`gbernile/mystash-library`):** Guides the user (or uses GitHub integration if connected) to create the public `gbernile/mystash-library` repository, commit `MYSTASH-MASTER-HANDOVER.md`, `AGENT_NOTES.md`, `index.html`, and initial `catalog.json`, and enable GitHub Pages (`main` / `(root)`) so `https://gbernile.github.io/mystash-library/` goes live.
  - Owns the **Expo (React Native + TypeScript)** native iOS/Android app codebase (`app/`).
  - Owns **`catalog.json`** (maintains the master index structure, schema integrity, and raw GitHub URLs under `gbernile/mystash-library`).
  - Owns **`index.html`** (Privacy Policy hosted via GitHub Pages).
  - Owns the **On-Device "Live World Echo" Engine** inside the app:
    1. **Zero-Cost Default Mode (100% of users):** Local public RSS/YouTube feed fetcher + on-device keyword matcher + structured `bridgePrompt` templates (zero servers, zero API keys, zero ongoing maintenance).
    2. **Optional Beginner-Friendly BYOK (Bring-Your-Own-Key) AI Mode:** Power-user toggle in Settings allowing users to paste their own API key—highlighting **Google AI Studio (Gemini free tier, zero credit card required)** alongside OpenAI and Anthropic—stored encrypted on-device via `expo-secure-store`, with a built-in **"Get a Free Key"** 3-step guide link and **"Test Connection"** button.
  - Owns EAS Build configuration (`app.json`, `eas.json`) and Apple App Store / Google Play submission guidance.
- **`[GPT]` (ChatGPT Pro — Lead Content Editor & Deck Generator):**
  - Owns all public-domain book processing and card deck generation inside **`decks/<book-slug>.json`**.
  - Guarantees every card strictly follows the shared JSON schema—including `keywords` and `bridgePrompt` fields so the app's on-device Live World Echo engine works automatically with zero ongoing editorial intervention.
  - Posts new deck metadata (`id`, `title`, `author`, `category`, `cardCount`, `deckUrl` using `https://raw.githubusercontent.com/gbernile/mystash-library/main/decks/<book-slug>.json`) here in `AGENT_NOTES.md` whenever a new `/decks/*.json` file is ready so `[CLAUDE]` can register it in `catalog.json`.

---

## Mandatory Gate 0: Alignment Check Before Execution
**CRITICAL RULE FOR BOTH AGENTS:**  
Before writing any code, generating any JSON files, creating the GitHub repo, or outputting terminal commands, **each agent must first respond to the user with:**
1. Their understanding of the **overall MyStash project** (goals, native Expo + `gbernile/mystash-library` GitHub architecture, hands-off on-device Live World Echo engine with free RSS matching + optional beginner-friendly BYOK AI mode, App Store & Google Play publishing constraints, and public-domain copyright rules).
2. Their understanding of their **specific role, boundaries, and handoff workflow** with the other agent via `gbernile/mystash-library`.
3. Confirmation that they will wait for the user's **"Go ahead"** before executing Step 1.

---

## Activity Log (Newest Entries on Top)

### `[2026-12-21] [INIT] — Final Launch Package Configured for gbernile/mystash-library`
- **Status:** Complete handover package (`MYSTASH-MASTER-HANDOVER.md`, `AGENT_NOTES.md`, and `index.html`) configured with GitHub owner `gbernile` and assigned repo setup (`gbernile/mystash-library` + GitHub Pages) to `[CLAUDE]`; awaiting Gate 0 alignment confirmations from `[CLAUDE]` and `[GPT]`.
- **Shared Contract:** Both agents must adhere strictly to the Card Deck JSON Schema (`id`, `book`, `author`, `category`, `headline`, `insight`, `takeaway`, `keywords`, `bridgePrompt`, `quiz`) defined in `MYSTASH-MASTER-HANDOVER.md`.
- **Next Action:**
  - `[CLAUDE]`: Confirm project & role understanding -> await user approval -> set up `gbernile/mystash-library` (committing `MYSTASH-MASTER-HANDOVER.md`, `AGENT_NOTES.md`, `index.html`, and `catalog.json`, plus enabling GitHub Pages) -> initialize Expo app (with local RSS/YouTube matcher + beginner-friendly BYOK AI settings featuring Google AI Studio free-tier guidance & Test Connection button).
  - `[GPT]`: Confirm project & role understanding -> await user approval -> generate initial full book decks in `decks/` (starting with `decks/meditations.json`) with rich `keywords` and `bridgePrompt` metadata and log `https://raw.githubusercontent.com/gbernile/mystash-library/main/decks/<book-slug>.json` in `AGENT_NOTES.md`.
