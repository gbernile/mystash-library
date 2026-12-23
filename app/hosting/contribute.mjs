// Ideas sent by visitors who want to become museum contributors. Like testers' notes, they wait in private storage on Cloudflare.
// Only the ideas the museum chooses are copied to contributions.json, which everyone can read.
import { answer, clientOf, hasKey, isOwnPage, readBody, words } from './private.mjs';

export const ROOMS = ['Philosophy', 'Strategy', 'Psychology', 'Economics', 'Literature', 'History', 'Science'];
/** Nobody has more than a few good ideas in a day. Together they keep a prankster from filling the storage. */
export const MOST_PER_DAY = { sender: 5, all: 300 };
const LARGEST = 20_000;
const isCode = (x) => typeof x === 'string' && /^[a-z0-9]{16,40}$/.test(x);

/** Only the fields the page says it sends, at sensible lengths. Null when it can't be hung as it is. */
export function cleanIdea(body) {
  const idea = {
    headline: words(body?.headline, 90),
    insight: words(body?.insight, 900),
    takeaway: words(body?.takeaway, 300),
    room: ROOMS.includes(body?.room) ? body.room : '',
    spark: words(body?.spark, 120),
    name: words(body?.name, 60),
  };
  const whole = idea.headline && idea.insight && idea.room && idea.name && body?.agreed === true;
  return whole && isCode(body.ref) && isCode(body.key) ? { ref: body.ref, key: body.key, idea } : null;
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
