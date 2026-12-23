/** One story from a news source. Only these fields are ever kept: never the whole article. */
export type Story = {
  id: string;
  title: string;
  source: string;
  url: string;
  /** The museum contributor who brought it. Without one, it was matched automatically. */
  by?: string;
};

/** Stories, and which of them fit which card (story ids by card id, best first). */
export type News = { stories: Story[]; matches: Record<string, string[]> };
export const NO_NEWS: News = { stories: [], matches: {} };
