/** One story from a news source. Only these fields are ever kept: never the whole article. */
export type Story = {
  id: string;
  title: string;
  /** The opening words from the feed. Used for matching, and never shown. */
  summary: string;
  source: string;
  /** Missing on sample stories. */
  url?: string;
  sample?: boolean;
};
