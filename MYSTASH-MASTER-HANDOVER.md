# Master Handover & Multi-Agent Collaboration Protocol: MyStash (Native iOS & Android App)

**Date:** December 21, 2026  
**Project Owner:** Non-coding solo creator (GitHub account: `gbernile`, using existing Apple Developer, Google Play Console, Claude Max, and ChatGPT Pro accounts).  
**Target:** Build and publish a 100% free, ad-free, native mobile microlearning app (inspired by Deepstash) on the **Apple App Store** and **Google Play Store** featuring bite-sized idea cards from royalty-free public-domain classics—plus an automated, zero-server **"Live World Echo"** engine that connects timeless ideas to current events (news articles & YouTube videos) directly on the user's device.

---

## 1. Context & Architectural Vision
1. **Core Product:** A sleek, ad-free, 100% free native iOS and Android microlearning app translating timeless public-domain classics (Stoicism, strategy, psychology, philosophy, economics) into punchy 60-second insight cards with audio narration, daily streaks, and quick quizzes.
2. **Hands-Off Sustainability (Zero Servers, Zero Ongoing Maintenance):**
   - The creator wants **zero backend servers, zero recurring API bills, and zero daily editorial maintenance** after initial release (aside from occasional app/catalog updates).
   - Therefore, all current-event matching and optional AI synthesis happen **100% locally on the user's device**:
     - **Default Free Tier (Built-in for 100% of Users):** The app silently fetches open public RSS feeds (news outlets + educational YouTube channel RSS feeds) directly on the device, matches live headlines/videos against each card's pre-tagged `keywords`, and presents a **"Live World Echo"** card linking the real-world story to the classic idea via the card's `bridgePrompt`.
     - **Optional Beginner-Friendly BYOK AI Mode (Bring Your Own Key):** Users who want custom AI commentary connecting today's news/video to the classic card can optionally paste their own API key in Settings (stored encrypted on-device via `expo-secure-store`). Because regular ChatGPT/Claude subscriptions do not include API keys, the Settings screen must make setup effortless for everyday users by **highlighting Google AI Studio (Gemini free tier—zero credit card required)** alongside OpenAI and Anthropic, including a 3-step **"Get a Free Key"** guide button and a **"Test Connection"** button.
3. **Why Expo + Shared GitHub Repository (`gbernile/mystash-library`):**
   - Wrapping a web page risks rejection under **Apple App Store Guideline 4.2 (Minimum Functionality)**. Building with **Expo (React Native + TypeScript)** and compiling via **EAS Build** (free tier) delivers genuine native `.ipa` and `.aab` binaries without local Xcode/Android Studio complexity.
   - A **shared public GitHub repository (`https://github.com/gbernile/mystash-library`)** serves as the optional remote catalog (`catalog.json` + `decks/*.json`), Privacy Policy host (`https://gbernile.github.io/mystash-library/`), and **asynchronous workspace/message board between Claude Max and ChatGPT Pro**.

---

## 2. MANDATORY GATE 0 RULE: Alignment Before Action
**STOP — READ THIS FIRST BEFORE GENERATING ANY CODE, FILES, OR COMMANDS:**  
The project owner explicitly requires both **Claude Max** and **ChatGPT Pro** to prove alignment before doing any actual work.  

In your **very first reply** after reading this handover:
1. **Do NOT write code, JSON decks, terminal commands, or create GitHub repos/files yet.**
2. State clearly in your own words:
   - Your understanding of the **overall MyStash project** (purpose, native Expo architecture, zero-server on-device Live World Echo engine with free RSS matching + optional beginner-friendly BYOK AI mode, `gbernile/mystash-library` GitHub catalog, and App Store / Google Play requirements).
   - Your understanding of your **specific role, boundaries, and collaboration workflow** with the other AI assistant through `gbernile/mystash-library` (`AGENT_NOTES.md`, `catalog.json`, and `decks/*.json`).
3. Ask the user for confirmation (**"Ready when you say go"**) before starting Step 1.

---

## 3. Multi-Agent Collaboration Protocol (Claude Max & ChatGPT Pro)
You are **co-developers working as a coordinated two-agent team** for a non-coding user. Because you cannot message each other directly, **the user's GitHub repository (`gbernile/mystash-library`) is your shared workspace and message board.**

### Role Division & File Ownership
| Agent | Primary Role | Owned Files & Responsibilities |
| :--- | :--- | :--- |
| **Claude Max (`[CLAUDE]`)** | **Lead Mobile Engineer, Repo Setup Lead, Catalog Owner & Release Architect** | - **Initializes `gbernile/mystash-library`** (either directly via GitHub integration or by guiding the user step-by-step), commits `MYSTASH-MASTER-HANDOVER.md`, `AGENT_NOTES.md`, `index.html`, and `catalog.json`, and enables GitHub Pages (`https://gbernile.github.io/mystash-library/`).<br>- Builds and maintains the Expo (React Native + TypeScript) codebase (`app/`).<br>- Implements the on-device **Live World Echo** engine (local RSS/YouTube XML parser + keyword matcher + optional `expo-secure-store` BYOK AI client with Google AI Studio free-tier onboarding & Test Connection button).<br>- **Owns `catalog.json`** (maintains the master index, schema integrity, and raw GitHub URLs consumed by the app).<br>- Owns `index.html` (Privacy Policy for GitHub Pages), `app.json`, and `eas.json`.<br>- Guides the user step-by-step through EAS Build, TestFlight, Google Play Closed Testing, and Store submissions. |
| **ChatGPT Pro (`[GPT]`)** | **Lead Content Editor & Book Deck Generator** | - Ingests public-domain book files (`.txt` / `.epub` from Project Gutenberg or Standard Ebooks).<br>- Rewrites archaic prose into punchy modern idea cards with quizzes, `keywords`, and `bridgePrompt` hooks.<br>- **Owns `decks/<book-slug>.json`** files.<br>- Posts new deck metadata (`id`, `title`, `author`, `category`, `cardCount`, `deckUrl`) in `AGENT_NOTES.md` whenever a new deck is created so `[CLAUDE]` can add it to `catalog.json`. |

### Asynchronous Coordination via `AGENT_NOTES.md`
- Whenever either assistant completes a milestone, adds a file, or needs an update from the partner assistant, it must provide an updated entry for **`AGENT_NOTES.md`** (tagged `[CLAUDE]` or `[GPT]`) for the user to commit to `gbernile/mystash-library`.
- Because the user has **no coding experience**, both assistants must always provide complete, copy-pasteable files (never partial diffs) and exact step-by-step instructions.

---

## 4. Shared GitHub Repository Structure (`gbernile/mystash-library`)
```text
gbernile/mystash-library/
├── README.md                # Project overview
├── AGENT_NOTES.md           # Shared message board between [CLAUDE] and [GPT]
├── index.html               # Static Privacy Policy (https://gbernile.github.io/mystash-library/)
├── catalog.json             # Master book index (Owned & maintained by [CLAUDE])
├── decks/                   # Book card JSON files (Owned & generated by [GPT])
│   ├── meditations.json
│   ├── art-of-war.json
│   └── enchiridion.json
└── app/                     # Expo (React Native) source code (Owned by [CLAUDE])
```

### Master `catalog.json` Contract (Owned by `[CLAUDE]`)
`[CLAUDE]` maintains `catalog.json` and configures the Expo app to fetch `https://raw.githubusercontent.com/gbernile/mystash-library/main/catalog.json` on launch (with graceful offline fallback).

```json
{
  "schemaVersion": 2,
  "updatedAt": "2026-12-21",
  "books": [
    {
      "id": "meditations",
      "title": "Meditations",
      "author": "Marcus Aurelius",
      "category": "Philosophy",
      "cardCount": 25,
      "deckUrl": "https://raw.githubusercontent.com/gbernile/mystash-library/main/decks/meditations.json"
    }
  ]
}
```

---

## 5. Strict Card Deck JSON Schema (Shared Data Contract)
Every file inside `/decks/*.json` (generated by `[GPT]`) and the bundled offline fallback `assets/starter-deck.json` (embedded by `[CLAUDE]`) **must strictly follow this exact schema**:

```json
[
  {
    "id": "book-slug-001",
    "book": "Exact Book Title",
    "author": "Author Full Name",
    "category": "Philosophy",
    "headline": "Short Curiosity-Driven Hook (Under 10 Words)",
    "insight": "Clear, modern-English explanation of one single concept (45-70 words).",
    "takeaway": "One concrete, actionable sentence showing how to apply this idea today.",
    "keywords": ["control", "anxiety", "crisis", "leadership", "stress"],
    "bridgePrompt": "Notice how today's headline tests the timeless boundary between events outside our control and how we choose to respond:",
    "quiz": {
      "question": "Short comprehension question testing the core insight?",
      "options": [
        "Correct answer option",
        "Plausible distractor 1",
        "Plausible distractor 2"
      ],
      "answerIndex": 0
    }
  }
]
```

### Mandatory Field Rules
- `id`: Lowercase kebab-case book slug + 3-digit sequential number (`meditations-001`, `art-of-war-014`). Must be globally unique across all books.
- `category`: Single broad tag from: `Philosophy`, `Psychology`, `Strategy`, `History`, `Economics`, `Science`, `Literature`.
- `headline`: Punchy, curiosity-driven hook under 10 words; no clickbait punctuation.
- `insight`: **45–70 words.** Translate dense 18th/19th-century or classical prose into crisp, everyday modern English. One distinct idea per card.
- `takeaway`: **1 sentence.** Concrete habit, mindset shift, or real-world application.
- `keywords`: **4–6 lowercase single-word theme tags** (e.g., `["anger", "patience", "conflict", "workplace"]`) chosen to match real-world news headlines and educational video titles on the user's device.
- `bridgePrompt`: **1 evergreen framing sentence** used by the app's free local matcher to introduce a matched live headline/video without needing an AI server.
- `quiz`: Required on all store decks. Randomize which index (`0`, `1`, or `2`) holds the correct answer.

---

## 6. Native Mobile App Specifications (For `[CLAUDE]`)
1. **Repository & Pages Setup First:** Help the user create the public repository `gbernile/mystash-library` (using Claude's GitHub integration if connected, or exact browser steps), commit `MYSTASH-MASTER-HANDOVER.md`, `AGENT_NOTES.md`, `index.html`, and initial `catalog.json`, and enable GitHub Pages (`main` / `(root)`) so `https://gbernile.github.io/mystash-library/` is live.
2. **Card Reader & Native Gestures:** Sleek dark-mode UI (`SafeAreaView`), horizontal swipe/pager navigation + `Previous`/`Next` buttons, and subtle native **haptic feedback** (`expo-haptics`).
3. **Offline-First Hybrid Library:** Bundle the **10 Starter Cards** (Section 8) inside `assets/starter-deck.json` for instant offline use on first launch; silently check `https://raw.githubusercontent.com/gbernile/mystash-library/main/catalog.json` when online and cache new decks in `AsyncStorage`. Include book/saved filters (`All Cards`, `Saved`, or by `Book Title`).
4. **On-Device "Live World Echo" Engine (Zero Servers, Zero Maintenance):**
   - **Built-in Public Feeds:** Bundle a curated list of 5–6 reliable, free public RSS/YouTube channel XML feeds (e.g., BBC World/Business, NPR News, Guardian World, plus educational YouTube channels via `https://www.youtube.com/feeds/videos.xml?channel_id=...`) fetched directly by the phone and cached locally for 12 hours.
   - **Free Local Keyword Matcher (Default):** Scores live feed items against each card's `keywords` array. When a match is found, displays a **"Live World Echo"** drawer at the bottom of the card showing the `bridgePrompt`, the live article/video title + source, and a **"Watch Video" / "Read Story"** button (`expo-web-browser` / `Linking.openURL`). Gracefully hides or shows an evergreen reflection if offline.
   - **Optional Beginner-Friendly BYOK AI Mode:** In Settings, provide an optional **"AI Deep Connection (BYOK)"** section where users can choose a provider—defaulting to **Google Gemini (Free Tier via Google AI Studio, no credit card needed)** alongside **OpenAI** and **Anthropic**—and paste their API key (stored encrypted on-device via `expo-secure-store`, never sent anywhere except their chosen AI provider). Include:
     - A **"Get a Free Key"** button linking directly to Google AI Studio (`https://aistudio.google.com/apikey`) with a 3-step plain-English walkthrough.
     - A **"Test Connection"** button confirming the key works immediately.
     - When enabled, tapping **"Generate AI Connection"** on a matched headline/video sends the classic card + live headline directly from the phone to that API (`gemini-2.5-flash` / `gpt-4o-mini` / `claude-haiku`) to produce a custom 3-sentence real-world analysis.
5. **Audio Narration (`expo-speech`):** Per-card `Listen` (Play/Stop) button with speed toggle (`1.0x`, `1.25x`).
6. **Interactive Quiz Mode & Daily Streak:** Track daily streak (>= 3 cards/day) in `AsyncStorage`; show multiple-choice `quiz` every 5th card or via a `Quiz Me` button.
7. **Native Daily Study Reminders (`expo-notifications`):** Local daily notification toggle in Settings.
8. **Store Compliance & Legal Screen:** **About & Public Domain Sources** screen + link to `https://gbernile.github.io/mystash-library/`, explicitly noting that RSS feeds are fetched directly on-device and optional BYOK API keys never leave the user's device except to call their chosen AI provider.

---

## 7. Content & Store Compliance Rules (For Both Assistants)
1. **Public-Domain Hygiene:** Only use texts verified as public domain in both the US and EU (authors deceased >70 years / Project Gutenberg / Standard Ebooks) and public-domain translations (e.g., George Long for Marcus Aurelius, Lionel Giles for Sun Tzu).
2. **Batch Processing SOP (`[GPT]`):** Process uploaded books in batches of **3–5 chapters per prompt**, generating **20–30 cards per batch** with continuous sequential IDs (`-001` to `-025`, then `-026` to `-050`), always including `keywords` and `bridgePrompt`.
3. **Google Play Closed Testing Rule:** If the user's personal Google Play account was created after November 13, 2023 and has no prior published production apps, guide them through the mandatory **14-day closed test with at least 12 opted-in testers** before applying for Production access.

---

## 8. Built-In Starter Deck (`assets/starter-deck.json` — 10 Cards)
`[CLAUDE]` embeds this exact 10-card JSON array as the default offline library; `[GPT]` uses these exact IDs/slugs as the baseline when expanding these books.

```json
[
  {
    "id": "meditations-001",
    "book": "Meditations",
    "author": "Marcus Aurelius",
    "category": "Philosophy",
    "headline": "Control Your Mind, Not External Events",
    "insight": "You have absolute power over your own mind, but zero control over outside events. Realizing this gives you immediate strength. Other people's actions, traffic, weather, and past mistakes cannot actually harm your character unless you choose to let your own judgments turn them into suffering.",
    "takeaway": "When something frustrates you today, pause and separate the raw event from the story you are telling yourself about it.",
    "keywords": ["control", "crisis", "anxiety", "market", "uncertainty"],
    "bridgePrompt": "Notice how today's headline tests the timeless boundary between external events we cannot control and how we choose to respond:",
    "quiz": {
      "question": "According to Marcus Aurelius, where does true personal strength come from?",
      "options": [
        "Recognizing you control your mind rather than external events",
        "Predicting and preventing outside problems before they happen",
        "Ignoring all responsibilities and isolating yourself from society"
      ],
      "answerIndex": 0
    }
  },
  {
    "id": "meditations-002",
    "book": "Meditations",
    "author": "Marcus Aurelius",
    "category": "Philosophy",
    "headline": "Expect Difficult People Every Morning",
    "insight": "Start every morning by reminding yourself that you will meet people who are meddling, ungrateful, arrogant, or selfish. They act this way because they do not know better, not to spite you personally. Expecting human flaws in advance removes shock and keeps your patience intact.",
    "takeaway": "Before checking messages each morning, mentally rehearse staying calm when someone behaves unreasonably.",
    "keywords": ["conflict", "anger", "patience", "politics", "dispute"],
    "bridgePrompt": "See how this 2,000-year-old Stoic reminder applies to the human friction behind today's story:",
    "quiz": {
      "question": "Why does Marcus Aurelius recommend expecting difficult people each morning?",
      "options": [
        "So you can avoid speaking to anyone all day",
        "Because anticipating human flaws prevents shock and preserves patience",
        "To prepare clever arguments to win every disagreement"
      ],
      "answerIndex": 1
    }
  },
  {
    "id": "art-of-war-001",
    "book": "The Art of War",
    "author": "Sun Tzu",
    "category": "Strategy",
    "headline": "Win Before the Battle Even Begins",
    "insight": "Supreme excellence is not winning a hundred victories in a hundred battles; it is subduing the enemy without fighting at all. Exhausting your energy in head-on clashes destroys both sides. Smart strategists shape conditions, alliances, and positioning early so conflict becomes unnecessary.",
    "takeaway": "Look for a way to solve your toughest current work bottleneck through better preparation rather than brute-force effort.",
    "keywords": ["strategy", "negotiation", "alliance", "competition", "diplomacy"],
    "bridgePrompt": "Watch how modern positioning and early preparation play out in this real-world story:",
    "quiz": {
      "question": "What does Sun Tzu define as supreme excellence in strategy?",
      "options": [
        "Winning every head-on battle regardless of casualties",
        "Achieving your objective without needing to fight at all",
        "Attacking immediately before gathering any information"
      ],
      "answerIndex": 1
    }
  },
  {
    "id": "art-of-war-002",
    "book": "The Art of War",
    "author": "Sun Tzu",
    "category": "Strategy",
    "headline": "Appear Weak When You Are Strong",
    "insight": "All warfare and high-stakes competition rely on managing perception. When you are capable, feign inability; when you are active, appear inactive. Making a rival overconfident causes them to drop their guard and reveal their true priorities while you conserve energy.",
    "takeaway": "In negotiations, listen twice as much as you speak instead of revealing all your leverage upfront.",
    "keywords": ["rival", "secret", "leverage", "surprise", "power"],
    "bridgePrompt": "Notice how perception and strategic restraint shape high-stakes outcomes in today's news:",
    "quiz": {
      "question": "What happens when you appear less capable than you actually are?",
      "options": [
        "Competitors become overconfident and lower their guard",
        "You automatically forfeit your strategic position",
        "Your own team loses all discipline"
      ],
      "answerIndex": 0
    }
  },
  {
    "id": "enchiridion-001",
    "book": "The Enchiridion",
    "author": "Epictetus",
    "category": "Philosophy",
    "headline": "Events Never Upset You, Opinions Do",
    "insight": "People are not disturbed by things themselves, but by the judgments they attach to those things. Death, rejection, or financial loss only feel unbearable because we label them as catastrophes. The moment you drop the dramatic label, the emotional panic loses its fuel.",
    "takeaway": "Catch yourself using words like 'ruined' or 'disaster' today and replace them with neutral, factual descriptions.",
    "keywords": ["panic", "fear", "crash", "loss", "emotion"],
    "bridgePrompt": "Observe how public reaction and dramatic framing amplify the real-world event in this story:",
    "quiz": {
      "question": "What actually causes emotional disturbance according to Epictetus?",
      "options": [
        "The physical event itself",
        "Bad luck caused by external forces",
        "Our own judgments and labels attached to events"
      ],
      "answerIndex": 2
    }
  },
  {
    "id": "enchiridion-002",
    "book": "The Enchiridion",
    "author": "Epictetus",
    "category": "Psychology",
    "headline": "Don't Demand Reality Fit Your Wishes",
    "insight": "Do not demand that events happen as you wish, but wish that they happen as they actually do happen, and your life will flow smoothly. Fighting reality after it has already occurred wastes energy on wishing the past were different instead of adapting to what is in front of you.",
    "takeaway": "When a plan falls apart today, immediately ask 'What is my best next move now?' instead of complaining.",
    "keywords": ["change", "adapt", "disruption", "shift", "recovery"],
    "bridgePrompt": "See how adapting to sudden disruption instead of resisting it plays out in today's headline:",
    "quiz": {
      "question": "How does Epictetus suggest we relate to unexpected events?",
      "options": [
        "Accept reality as it unfolds and adapt to it",
        "Refuse to compromise until the world matches your plan",
        "Avoid making any plans or goals altogether"
      ],
      "answerIndex": 0
    }
  },
  {
    "id": "self-reliance-001",
    "book": "Self-Reliance",
    "author": "Ralph Waldo Emerson",
    "category": "Psychology",
    "headline": "Envy Is Ignorance and Imitation Is Suicide",
    "insight": "Every person eventually reaches a point in their education where they realize that envy is ignorance and imitation is suicide. Copying someone else's path means abandoning the unique strengths only you possess. No kernel of nourishing corn can come to you except through your own effort.",
    "takeaway": "Stop copying a peer's routine this week and double down on one skill that feels natural to you.",
    "keywords": ["innovation", "original", "creator", "startup", "identity"],
    "bridgePrompt": "Look at how original thinking vs. copying the crowd shows up in this modern story:",
    "quiz": {
      "question": "What does Emerson warn happens when you imitate others?",
      "options": [
        "You accelerate your personal mastery",
        "You abandon your own unique potential and strengths",
        "You automatically earn society's lasting respect"
      ],
      "answerIndex": 1
    }
  },
  {
    "id": "self-reliance-002",
    "book": "Self-Reliance",
    "author": "Ralph Waldo Emerson",
    "category": "Philosophy",
    "headline": "Foolish Consistency Is a Small Mind's Hobgoblin",
    "insight": "A foolish consistency is the hobgoblin of little minds, adored by small-minded politicians and philosophers. Never trap yourself into defending an outdated opinion just because you said it yesterday. Speak what you think truthfully today, even if it contradicts everything you believed last year.",
    "takeaway": "Admit openly when new evidence changes your mind about an old belief.",
    "keywords": ["policy", "debate", "evidence", "science", "decision"],
    "bridgePrompt": "Notice how updating outdated assumptions in light of new evidence shapes today's world:",
    "quiz": {
      "question": "Why does Emerson criticize 'foolish consistency'?",
      "options": [
        "Because changing your mind based on new truth is a sign of growth",
        "Because reliable habits are useless in daily life",
        "Because you should never keep promises to friends"
      ],
      "answerIndex": 0
    }
  },
  {
    "id": "walden-001",
    "book": "Walden",
    "author": "Henry David Thoreau",
    "category": "Philosophy",
    "headline": "The Price of Anything Is Your Life",
    "insight": "The true cost of anything is the amount of life you are required to exchange for it, immediately or in the long run. Before buying a luxury item or chasing a status symbol, calculate how many hours of your finite freedom you had to trade to earn that money.",
    "takeaway": "Before making your next non-essential purchase, divide its price by your hourly wage to see its true cost in hours.",
    "keywords": ["economy", "spending", "consumer", "wealth", "work"],
    "bridgePrompt": "Reflect on what modern money, work, and consumer habits truly cost in human time through this story:",
    "quiz": {
      "question": "How does Thoreau measure the real cost of any purchase?",
      "options": [
        "By comparing prices across multiple merchants",
        "By the amount of your life and time exchanged for it",
        "By how much resale value the item holds"
      ],
      "answerIndex": 1
    }
  },
  {
    "id": "shortness-of-life-001",
    "book": "On the Shortness of Life",
    "author": "Seneca",
    "category": "Philosophy",
    "headline": "Guard Your Time More Fiercely Than Money",
    "insight": "People are tight-fisted with their money and property, yet they casually hand over their time—the one resource where greed is actually a virtue. Anyone can demand an hour of your attention and you give it away without thinking, even though lost time can never be earned back.",
    "takeaway": "Decline one low-value meeting or obligation this week to protect an uninterrupted hour for yourself.",
    "keywords": ["attention", "screen", "burnout", "productivity", "time"],
    "bridgePrompt": "See how the modern battle for human attention mirrors Seneca's warning in today's story:",
    "quiz": {
      "question": "What paradox does Seneca point out about how people treat time?",
      "options": [
        "People hoard money carefully while giving away irreplaceable time freely",
        "People value free time far more than financial wealth",
        "Time is unlimited so generosity with it costs nothing"
      ],
      "answerIndex": 0
    }
  }
]
```

---

## 9. Kickoff Prompts for the User (Gate 0 Alignment Check)
- **Send to Claude Max (attach `MYSTASH-MASTER-HANDOVER.md`, `AGENT_NOTES.md`, and `index.html`):**  
  *"Read `MYSTASH-MASTER-HANDOVER.md` and `AGENT_NOTES.md`. Before writing any code, creating `gbernile/mystash-library`, creating `catalog.json`, or giving me any commands, explain back to me your understanding of the overall MyStash project (including the on-device Live World Echo RSS matcher + optional beginner-friendly BYOK AI mode with Google AI Studio free-tier onboarding), your specific role (setting up `gbernile/mystash-library` + GitHub Pages, and owning the Expo app, `catalog.json`, and `index.html`), and how you will coordinate with ChatGPT Pro through `gbernile/mystash-library`. Wait for my go-ahead before doing anything."*
- **Send to ChatGPT Pro (attach `MYSTASH-MASTER-HANDOVER.md` and `AGENT_NOTES.md`):**  
  *"Read `MYSTASH-MASTER-HANDOVER.md` and `AGENT_NOTES.md`. Before generating any JSON decks or files, explain back to me your understanding of the overall MyStash project, your specific role (creating book decks in `/decks/` with `keywords` and `bridgePrompt` metadata and logging updates in `AGENT_NOTES.md` with `https://raw.githubusercontent.com/gbernile/mystash-library/main/decks/<book-slug>.json` so Claude can update `catalog.json`), and how you will coordinate with Claude Max through `gbernile/mystash-library`. Wait for my go-ahead before doing anything."*
