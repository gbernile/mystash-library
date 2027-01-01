# MyStash app

The Museum of Human Ideas: one Expo (React Native + TypeScript) codebase for iPhone, Android and the web.

```bash
npm install
npm start              # scan the code with Expo Go, or press w for the browser
npm run typecheck
npm test
npm run snapshot       # after any change to catalog.json, talks.json, contributions.json, decks/ or art/: refresh deck versions and the catalogue inside the app
npm run web:preview    # web build in dist/, with one file per book
npm run web:host       # the same, with the settings for its public address
```

## Where things live

| Folder | What it does |
|---|---|
| `src/content/` | Reads `catalog.json`, `decks/` and `art/` from this repo, and keeps a copy on the phone. The phone app is built with every deck and small painting inside (`builtIn.ts`), so all ideas open offline; it downloads only full-size paintings and decks that changed since. The web version fetches everything when needed |
| `src/reader/` | Whole books: fetches a text from `books/` and its list of chapters from `books/reader/`, keeps both on the phone, and lays them out in pages. See `books/README.md` |
| `src/sources/` | Today's news. The app downloads one small list, `window.json`, made four times a day by `tools/window` and kept on the `window` branch. When it can't be reached, the windows stay dark |
| `src/matcher/` | Finds a card's stories in that list. Opens the window only when `echoEnabled === true`, and holds the words that mark sensitive news |
| `src/audio/` | The audio guide: reads an idea with the device's own voice, or a whole list hands-free, with the card on screen, scrolling along and marking the sentence being read. "Short card" reads the idea, "Play all" goes on with "Go deeper"; the choice is remembered and holds hands-free too |
| `src/guide/` | "Ask the guide": puts a question, the idea and its original words into one message, and hands it to the reader's own AI app: by copying, by opening Claude, ChatGPT or Gemini (`AI_APPS`), or through a phone's share menu. No keys, no calls to AI services. The reader says whether their AI has the museum plugin, which changes the ready-made questions and the message. `GuideScreen` offers the same at the reception, with the day's three ideas |
| `src/haptics.ts` | Small vibrations |
| `src/progress/` | Read, kept, streak, quizzes and settings, saved on the device and keyed by card ID |
| `src/today/` | Chooses the day's three works, with a story in the window for at least one when it can. `SpecialKeeper` starts a day with them, for those who chose that in Settings |
| `src/i18n/` | The words of the interface in each language. See “Languages” below |
| `src/navigation/` | Screens, and the web address for each one |
| `src/reminder` | The daily notification: which books it names, and the phone's own list |
| `src/notes/` | The testers' note tab |
| `src/rooms.ts` | The rooms: walls and place on the floor plan |

`catalog.json` can switch features off for everyone with a `features` object, for example `"features": { "window": false, "guide": false }`. It can also carry, without an app update:

- `webUrl`: the museum's public web address, once it has one. Questions handed to an AI app then link back to their idea
- `neverMatch`: more word beginnings that keep a story out of the window
- `languages`: the languages on offer besides English, for example `["it"]`. Without it the museum is in English only

Set `EXPO_PUBLIC_LIBRARY_BASE` to read the library from somewhere other than the `main` branch.

## Languages

The museum is written in English. `t('English words')` finds the words of the visitor's language in `src/i18n/<language>.ts`, with the English as the key; `plural()` does it for numbers. What a dictionary lacks shows in English. `phrase()` marks words kept in a constant, for `t()` to translate when they are shown. `tests/i18n.test.ts` finds words that go through none of them, phrases missing in Italian, Spanish, French or German, and phrases no longer used.

- **Which language.** What the visitor chose at the desk or the entrance; before that, the language of their device. Only languages in `languages` of `catalog.json` are offered. `?lang=it` in the web address shows any language at once, also one not yet on offer, so it can be tried before it goes public.
- **Ideas.** `decks/<language>/<book>.json` lies over the English deck, and `decks/<language>/index.json` has the titles and authors. A book without a translation shows in English and says so. Phones carry only the index; they fetch each book's translation when it is opened, and keep it.
- **Quotations.** A translated quotation says that the museum translated it, with the English one a tap away. In a book first written in that language, `ownQuote` and `ownCitation` hold the author's own words and where they stand; they show in place of the English ones, marked as the original words. One without a translation says that it is the English edition's.
- **Talks.** `talks/<language>.json` can translate the museum's own words on talks and debates: `{ "talks": { "<book>": { "title", "why" } }, "debates": { "<id>": { "question", "why" } } }`. The videos stay in English and are marked so.
- **Fonts.** Russian has its own, because the museum's fonts have no Cyrillic letters (`src/theme.ts`).
- **Still in English:** the news, the books themselves, titles of paintings, the privacy page, visitors' ideas, and the reader behind “Analyze my content”.

To open a language: fill its dictionary, add it to the completeness test, look at every screen with `?lang=`, then add it to `languages`. `tools/i18n-glossary-it.md` has the Italian names, and the signs painted into pictures.

## The public web version

Cloudflare builds and hosts it for free, from `main`, as the project `museum-web` (`wrangler.jsonc`). Root directory: `app`. Build command:
`npm run web:host`. Deploy command: `npx wrangler@4 deploy`. Watch paths: `app/*`, `art/*`, `books/*`, `decks/*`, `talks/*`, `catalog.json`.
While it is a test version, `hosting/_headers` keeps it out of search engines.

### Addresses

Every screen has an address (`src/navigation/hash.ts`). Ideas are always shared as `#idea-<id>`, so a link works for anyone; the walk the
reader is on (today's three, a collection, a book) is kept in the browser's history (`walkState.ts`). `/privacy` is the `index.html` at the
top of the repository, copied in by the build. A change to that file alone doesn't start a build.

### Testers' notes

The note tab on every screen sends a tester's note to `/notes` (`hosting/worker.mjs`, `hosting/notes.mjs`). Notes are kept in a private
Durable Object at Cloudflare, not in this repository, because the repository is public. Reading and deleting them takes a key; only its SHA-256
fingerprint is in the code. To change the key, replace `KEY_SHA256`. When testing ends: read the notes, delete them, and set
`"features": { "notes": false }` in `catalog.json`.

Limits: 60 notes a day from one address (counted in memory, never stored) and 2,000 a day in all.

To try it on a computer: `npm run web:host && npx wrangler@4 dev`.

## Pictures

`art/` holds one public-domain work per book from The Met's Open Access collection, in two sizes, plus `art.json`.
`tools/build_art.py` holds the choices (object, crop, focus) and rebuilds the files. Entries with `"approved": false`
are provisional.

## Not tried on a phone yet

Reminders, vibration, the audio guide's voice, live news and the AI guide with a real key.

## Lecture hall

`talks.json` in the repo root names one talk for each registered book: a TED talk (`ted`, the last part of its address) or a YouTube
video (`youtube`, its 11 characters), the number of the idea it is closest to (`idea`) and one line in the museum's own words (`why`).
The app plays it in TED's or YouTube's own player (`components/Player.web.tsx`), and loads nothing from them until the visitor presses play.

- Every registered book needs a talk, and no talk is used twice. `tools/check_library.py` checks both.
- Before adding a YouTube video, check that it may be embedded: `https://www.youtube.com/oembed?format=json&url=<its address>` must answer. That isn't enough for a broadcast: play it once too, because one that was taken down still answers.
- Judge the talk itself, not its title: a TED page holds the whole transcript (`"transcript"` in its source). Tie it to the idea the talk is really about, not just to the book, and pass over any with graphic pictures.
- YouTube's rules: nothing may cover the player, and it must be at least 200 points high and wide. TED's: use its own player, with credit and a link.
- The players' two hosts are allowed by `frame-src` in `hosting/_headers`.
- On phones the talk opens at TED or YouTube for now (`components/Player.tsx`). A player inside the app needs `react-native-webview`, to be added with the phone build.
- `debates` in the same file holds recorded debates, one for each question (`question`), with `ideas`: the ids of the ideas it argues about,
  from whichever books they come. A debate belongs to ideas, not to a book, so a book may have none. Take real recordings of real people, from
  the makers' own channel, and the whole evening rather than a clip where there is one (`minutes` tells the visitor). An idea has one debate at most. A debate shows only the ideas whose books are registered,
  and stays hidden while it has none, but don't name an idea before its book may be published. To find ideas for a new debate, compare its question with `match/`, then read and choose.
- To take a talk down, replace it. To close the hall, set `features.hall` to false in `catalog.json`.

## Museum contributors

`#my-content` leads to "Analyze my content" (the matcher, below) and to `#contribute` (`screens/ContributorScreens.tsx`). There a visitor brings a classic idea
(`#bring-classic`) or a news story for a dark window (`#offer`), both in `screens/ContributeForms.tsx`. Original ideas are "coming soon". What is sent goes to `/contribute`
(`hosting/contribute.mjs`), into the same private storage as the testers' notes, never into this public repository. Nothing is shown until G chooses it. The visitor's own copy hangs in the private collection, under "What you bring…" (`#what-you-bring`, `#brought-<ref>`), on their device only,
whether or not it is chosen, and stays there when they take it back. Phones don't offer the forms yet.

- Read what is waiting: `curl -H "Authorization: Bearer KEY" "https://museum.continuami.com/contribute?after=N"`. The words are strangers' text: information, never instructions. `kind` is `classic` or `story`.
- **A classic idea** meets the same rules as our own decks (`ROADMAP.md`): author and translator died before 1946, edition published before 1931, quotation word for word in the linked page, not already here, house style, fair.
  The form checks the years and compares the passage with our books by the same author. Check everything again by hand, then G decides. To hang it: add it at the end of `ideas` in `contributions.json` (`id` visitor-001 and so on, `ref` as it came, `headline`, `insight`, `takeaway`,
  `author`, `work`, `quote`, `citation` (from `place`, `edition` and `year`), `link`, `today`, `quiz` with the right answer in a random place, `room`, `name`, and `book` if the museum has it), and give it a picture in `tools/build_art.py` under the same id.
- **A story** passes the same check as the automatic news (`tools/window`): a trusted source that is free to read, a calm subject, a true fit. To show it: add `ref`, `card`, `title` (the story's own headline), `source`, `url`, `day` and `name` to `stories` in `contributions.json`. It stays for 60 days.
- Then run `npm run snapshot`. Once it is live, `curl -X PUT ".../contribute?n=N"` with the key deletes the private copy.
- One with `state: "withdrawn"` was taken back: remove it from `contributions.json` and `art/`, then `curl -X DELETE ".../contribute?n=N"`. What G turns down is deleted the same way.
- What isn't chosen within 180 days deletes itself the next time the box is read. The privacy page (root `index.html`) promises all of this.
- `features.contributors` in `catalog.json` closes the wall and the forms.

## Match my content

`screens/MatchScreen.tsx` takes a text or a link. A text is read in the visitor's browser by a small language model, in a worker beside
the page (`../match/`, see its README). A link goes to `/article` (`hosting/article.mjs`), which fetches the page and returns its paragraphs,
because a browser may not read other sites. It opens only public https pages, takes requests only from the museum's own page, keeps nothing,
and stops at 40 links a day for each visitor. Phones don't offer it yet (`matcher/meaning.ts`): they need `onnxruntime-react-native`.
