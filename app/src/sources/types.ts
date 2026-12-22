/** One story from a news source. Only these fields are ever kept: never the whole article. */
export type Story = {
  id: string;
  title: string;
  /** The opening words. Only the samples carry them; never shown. */
  summary?: string;
  source: string;
  /** Missing on sample stories. */
  url?: string;
  sample?: boolean;
};

/** Stories, and which of them fit which card (story ids by card id, best first). Samples have no `matches`. */
export type News = { stories: Story[]; matches?: Record<string, string[]> };
