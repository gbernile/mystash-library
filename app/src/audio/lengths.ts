import { phrase } from '../i18n';

/** How much of an idea the audio guide reads. The choice is remembered, and holds hands-free too. */
export const LENGTHS = [
  { deeper: false, label: phrase('Short card'), hint: phrase('the idea and something to try') },
  { deeper: true, label: phrase('Play all'), hint: phrase('the idea, the original words and “Go deeper”') },
];
