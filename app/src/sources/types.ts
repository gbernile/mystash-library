/** One story from a news source. Only these fields are ever kept: never the article's text. */
export type Story = {
  id: string;
  title: string;
  /** The feed's own short description. Used for matching only. */
  summary: string;
  source: string;
  /** Missing on sample stories. */
  url?: string;
  sample?: boolean;
};

/** Anything that can supply stories: sample stories now, RSS feeds on the phone next. */
export type StorySource = { load: () => Promise<Story[]> };
