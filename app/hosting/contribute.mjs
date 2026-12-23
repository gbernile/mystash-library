// What visitors offer the museum: a classic idea, or a news story for a dark window. Like testers' notes, it waits in private storage on Cloudflare.
// Only what the museum chooses are copied to contributions.json, which everyone can read.
import { answer, clientOf, hasKey, isOwnPage, readBody, words } from './private.mjs';

export const ROOMS = ['Philosophy', 'Strategy', 'Psychology', 'Economics', 'Literature', 'History', 'Science'];
/** Nobody has more than a few good ideas in a day. Together they keep a prankster from filling the storage. */
export const MOST_PER_DAY = { sender: 5, all: 300 };
const LARGEST = 20_000;
const isCode = (x) => typeof x === 'string' && /^[a-z0-9]{16,40}$/.test(x);

/** A classic idea: every field the page asks for, and the most it may hold. All are needed. */
const CLASSIC = {
  headline: 90, insight: 900, author: 90, died: 40, work: 160, edition: 200, year: 40, quote: 1200, place: 160, link: 500,
  today: 1800, takeaway: 300, question: 200, right: 200, wrong1: 200, wrong2: 200, room: 20, name: 60,
};
/** A news story for one idea, by the idea's id. */
const STORY = { card: 100, link: 500, why: 300, name: 60 };

/** Only the fields the page says it sends, at sensible lengths. Null when something is missing. */
export function cleanIdea(body) {
  const fields = { classic: CLASSIC, story: STORY }[body?.kind];
  if (!fields || body.agreed !== true || !isCode(body.ref) || !isCode(body.key)) return null;
  const idea = { kind: body.kind };
  for (const [field, longest] of Object.entries(fields)) idea[field] = words(body[field], longest);
  if (Object.values(idea).some((text) => !text) || !/^https:\/\//i.test(idea.link)) return null;
  if (idea.kind === 'classic' ? !ROOMS.includes(idea.room) : !/^[a-z0-9-]+-\d+$/.test(idea.card)) return null;
  return { ref: body.ref, key: body.key, idea };
}

/** `box` keeps the ideas: addIdea(sent, now, most, sender), withdraw(ref, key), listIdeas(after), hang(n), removeIdeas(numbers). */
export async function answerContribute(request, box) {
  const url = new URL(request.url);
  const now = new Date().toISOString();

  if (request.method === 'POST') {
    if (!isOwnPage(request)) return answer({ error: 'Ideas come from the museum itself' }, 403);
    const { body, tooLong } = await readBody(request, LARGEST);
    if (tooLong) return answer({ error: 'Too long' }, 413);
    const sent = cleanIdea(body);
    if (!sent) return answer({ error: 'Something is missing' }, 400);
    const kept = await box.addIdea(sent, now, MOST_PER_DAY, clientOf(request));
    return kept ? answer({ ok: true }) : answer({ error: 'Enough ideas for today' }, 429);
  }
  // Two people may take an idea away: whoever sent it, with the code their device kept, and the museum, with its key
  if (request.method === 'DELETE' && !url.searchParams.has('n')) {
    if (!isOwnPage(request)) return answer({ error: 'Not from here' }, 403);
    const { body } = await readBody(request, LARGEST);
    if (!isCode(body?.ref) || !isCode(body?.key)) return answer({ error: 'Which idea?' }, 400);
    await box.withdraw(body.ref, body.key);
    return answer({ ok: true });
  }

  if (!(await hasKey(request))) return answer({ error: 'Private' }, 401);
  const numbers = (url.searchParams.get('n') ?? '').split(',').map(Number).filter(Boolean);
  if (request.method === 'GET') return answer({ ideas: await box.listIdeas(Number(url.searchParams.get('after')) || 0, now) });
  if (request.method === 'PUT') return answer({ hung: await box.hang(numbers) });
  if (request.method === 'DELETE') return answer({ removed: await box.removeIdeas(numbers) });
  return answer({ error: 'Not here' }, 405);
}
