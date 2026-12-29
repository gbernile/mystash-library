/** Where the library (catalog.json, decks/, art/) is read from. */
export const LIBRARY_ORIGIN = 'https://raw.githubusercontent.com/gbernile/mystash-library/release';
export const LIBRARY_BASE = process.env.EXPO_PUBLIC_LIBRARY_BASE ?? LIBRARY_ORIGIN;

/** Today's news, already paired with ideas. Written by .github/workflows/window.yml to its own branch. */
export const WINDOW_URL =
  process.env.EXPO_PUBLIC_WINDOW_URL ?? 'https://raw.githubusercontent.com/gbernile/mystash-library/window/window.json';

/** The museum plugin for AI apps: its address, and how to add it. */
export const PLUGIN_ADDRESS = 'https://museum-ai.continuami.com/mcp';
export const PLUGIN_PAGE = 'https://museum-ai.continuami.com/#add';

/** Served from the root index.html of the repository, which scripts/web-preview.mjs copies. */
export const PRIVACY_PAGE = 'https://museum.continuami.com/privacy';

/** Feature switches. catalog.json can override any of these with a `features` object. */
export const DEFAULT_FEATURES = {
  window: true,
  /** Questions about an idea, handed over to the reader's own AI app. */
  guide: true,
  /** Whole books, opened from their ideas. */
  fullText: true,
  /** The lecture hall: one TED or YouTube talk for each book. */
  hall: true,
  /** Analyze my content: finds the ideas closest to a visitor's own text. */
  match: true,
  /** Become a museum contributor: visitors send ideas, and the chosen ones hang on the visitors' wall. */
  contributors: true,
  /** The testers' note tab. Switch it off at launch. */
  notes: true,
  /** Quiet music in the rooms, one piece for each, with a button on every screen to switch it off. */
  music: true,
};
export type Features = typeof DEFAULT_FEATURES;
