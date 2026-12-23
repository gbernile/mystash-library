export type Draft = { headline: string; insight: string; takeaway: string; room: string; spark: string; name: string };
/** What this device remembers of an idea it sent. `key` is the secret half: with it the idea can be taken back. */
export type Sent = { ref: string; key: string; headline: string; day: string };

export const BLANK: Draft = { headline: '', insight: '', takeaway: '', room: '', spark: '', name: '' };
/** The museum's letter box cuts at the same lengths (hosting/contribute.mjs). */
export const LONGEST = { headline: 90, insight: 900, takeaway: 300, spark: 120, name: 60 };
const SHORTEST_IDEA = 60;

/** The first thing still missing, in words for the visitor. */
export function missing(draft: Draft, agreed: boolean): string | null {
  if (!draft.headline.trim()) return 'Give your idea a headline first.';
  if (draft.insight.trim().length < SHORTEST_IDEA) return 'Explain your idea a little more. Two or three sentences are enough.';
  if (!draft.room) return 'Choose the room it belongs in.';
  if (!draft.name.trim()) return 'Which name should go on the label? A first name or a pen name is fine.';
  if (!agreed) return 'Please tick the box above, so that the museum may hang it.';
  return null;
}

const code = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, '0')).join('');
export const newCodes = () => ({ ref: code(), key: code() });

export type Answer = 'arrived' | 'enough' | 'failed';

async function post(method: 'POST' | 'DELETE', url: string, body: object): Promise<Answer> {
  try {
    const response = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (response.status === 429) return 'enough';
    // A site without the letter box may answer any address with a page, so only a clear yes counts
    return response.ok && (await response.json()).ok === true ? 'arrived' : 'failed';
  } catch {
    return 'failed';
  }
}

export const sendIdea = (url: string, draft: Draft, codes: { ref: string; key: string }) => post('POST', url, { ...draft, ...codes, agreed: true });
export const takeBack = (url: string, { ref, key }: Sent) => post('DELETE', url, { ref, key });
