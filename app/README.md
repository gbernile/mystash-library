# MyStash app

The Museum of Human Ideas: one Expo (React Native + TypeScript) codebase for iPhone, Android and the web.

```bash
npm install
npm start              # scan the code with Expo Go, or press w for the browser
npm run typecheck
npm test
npm run snapshot       # refresh the library copy that ships inside the app
npm run web:preview    # self-contained web build in dist/
```

## Where things live

| Folder | What it does |
|---|---|
| `src/content/` | Reads `catalog.json`, `decks/` and `art/` from this repo, keeps a copy on the phone, and falls back to the bundled catalogue and ten welcome cards when offline |
| `src/sources/` | Where news stories come from. Only invented samples for now; RSS feeds plug in as another `StorySource` |
| `src/matcher/` | Pairs a card with a story. Opens the window only when `echoEnabled === true`, needs two keyword hits or one phrase, and skips sensitive news |
| `src/progress/` | Read, kept, streak, quizzes and settings, saved on the device and keyed by card ID |
| `src/today/` | Chooses the day's three works |
| `src/navigation/` | Screens, and the web address for each one |
| `src/reminder` | The daily notification: which books it names, and the phone's own list |
| `src/rooms.ts` | The rooms: walls and place on the floor plan |

`catalog.json` can switch features off for everyone with a `features` object, for example `"features": { "window": false }`.

Set `EXPO_PUBLIC_LIBRARY_BASE` to read the library from somewhere other than the `main` branch.

## Pictures

`art/` holds one public-domain work per book from The Met's Open Access collection, in two sizes, plus `art.json`.
`tools/build_art.py` holds the choices (object, crop, focus) and rebuilds the files. Entries with `"approved": false`
are provisional.

## Not built yet

Live RSS, AI with the reader's own key, audio, reminders, haptics.
