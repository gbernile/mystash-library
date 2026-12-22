// Testers' notes, sent from the note tab. Kept in private storage on Cloudflare, because this repository is public.
// The one key that opens them is not here: only its fingerprint is, and that can't be turned back into the key.
const KEY_SHA256 = '2f8dcc0a7d7696aa08107ce1e8ee8bbdcbd9ed5251fa791084aabeb635cccd92';

export const FACES = ['love', 'ok', 'lost', 'bad'];
/** The app sends no more than this in one go. */
const MOST_AT_ONCE = 20;
/** Far more than testers write. Together they keep a prankster from filling the storage, or from using up everyone's day. */
export const MOST_PER_DAY = { sender: 60, all: 2000 };
const LARGEST = 400_000;

const text = (value, longest) => (typeof value === 'string' ? value.trim().slice(0, longest) : '');

/** Only the fields the page says it sends, at sensible lengths. Anything else is dropped. */
export function cleanNotes(body) {
  if (!Array.isArray(body?.notes)) return [];
  return body.notes
    .slice(0, MOST_AT_ONCE)
    .map((note) => ({
      id: text(note?.id, 40),
      written: text(note?.written, 30),
      who: text(body.who, 60),
      device: text(body.device, 60),
      screen: text(note?.screen, 160),
      place: text(note?.place, 120),
      face: FACES.includes(note?.face) ? note.face : '',
      text: text(note?.text, 3000),
    }))
    .filter((note) => note.id && (note.face || note.text));
}

async function hasKey(request) {
  const key = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1] ?? '';
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('') === KEY_SHA256;
}

const answer = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });

/** `box` keeps the notes: add(notes, now, most, sender), list(after), remove(ids). */
export async function answerNotes(request, box) {
  const url = new URL(request.url);
  if (request.method === 'POST') {
    const from = request.headers.get('origin');
    if (from !== url.origin) return answer({ error: 'Notes come from the museum itself' }, 403);
    if (Number(request.headers.get('content-length')) > LARGEST) return answer({ error: 'Too long' }, 413);
    const raw = await request.text();
    if (raw.length > LARGEST) return answer({ error: 'Too long' }, 413);
    let notes = [];
    try {
      notes = cleanNotes(JSON.parse(raw));
    } catch {
      // Not JSON: nothing to keep
    }
    if (!notes.length) return answer({ error: 'No note in it' }, 400);
    const kept = await box.add(notes, new Date().toISOString(), MOST_PER_DAY, request.headers.get('cf-connecting-ip') ?? '');
    return kept ? answer({ ok: true }) : answer({ error: 'Enough notes for today' }, 429);
  }
  if (!(await hasKey(request))) return answer({ error: 'Private' }, 401);
  if (request.method === 'GET') return answer({ notes: await box.list(Number(url.searchParams.get('after')) || 0) });
  if (request.method === 'DELETE') {
    const ids = (url.searchParams.get('n') ?? '').split(',').map(Number).filter(Boolean);
    return answer({ removed: await box.remove(ids) });
  }
  return answer({ error: 'Not here' }, 405);
}
