export type Found = { book: string; index: number; score: number; passage: string };
export type Result = { found: Found[]; /** The text was one passage, so there is no point in quoting it back. */ alone: boolean };
export type Progress = { step: 'fetching' | 'reading'; done: number };

/** The phone app can't read by meaning yet: that comes with the phone build. Until then it doesn't offer it. */
export const canMatch = false;

export function findIdeas(_text: string, _progress: (now: Progress) => void): Promise<Result> {
  return Promise.reject(new Error('Not on phones yet'));
}

export type Article = { title: string; text: string };

export function fetchArticle(_url: string): Promise<Article> {
  return Promise.reject(new Error('Not on phones yet'));
}
