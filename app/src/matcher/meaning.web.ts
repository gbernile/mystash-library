import type { Article, Progress, Result } from './meaning';

export const canMatch = typeof Worker === 'function' && typeof WebAssembly === 'object';

type Answer = { job?: number; fetched?: number; read?: number; found?: Result['found']; alone?: boolean; failed?: string };

let worker: Worker | undefined;
let jobs = 0;

/** Finds the ideas closest in meaning to a text, on the visitor's own device (match/worker.mjs). */
export function findIdeas(text: string, progress: (now: Progress) => void): Promise<Result> {
  const mine = (worker ??= new Worker('./match/worker.mjs', { type: 'module' }));
  const job = ++jobs;
  return new Promise((resolve, reject) => {
    const done = () => {
      mine.removeEventListener('message', hear);
      mine.removeEventListener('error', fail);
    };
    const fail = () => {
      done();
      // A worker that didn't load never will: the next try starts another
      mine.terminate();
      if (worker === mine) worker = undefined;
      reject(new Error('The reader stopped'));
    };
    const hear = ({ data }: MessageEvent<Answer>) => {
      if (data.fetched !== undefined) return progress({ step: 'fetching', done: data.fetched });
      if (data.job !== job) return;
      if (data.read !== undefined) return progress({ step: 'reading', done: data.read });
      if (!data.found) return fail();
      done();
      resolve({ found: data.found, alone: !!data.alone });
    };
    mine.addEventListener('message', hear);
    mine.addEventListener('error', fail);
    mine.postMessage({ job, text });
  });
}

/** The words of a public web page, fetched by the museum's own site (hosting/article.mjs). */
export async function fetchArticle(url: string): Promise<Article> {
  const response = await fetch('/article', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url }) });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}
