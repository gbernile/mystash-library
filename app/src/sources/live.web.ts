import type { Feed } from './feeds';
import { sampleStories } from './sampleStories';
import type { Story } from './types';

/** Browsers aren't allowed to read other sites' feeds, so the web version shows invented stories, marked as samples. */
export const loadStories = async (_feeds: Feed[]): Promise<Story[]> => sampleStories;
