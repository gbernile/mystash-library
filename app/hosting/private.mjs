// What the museum's two private letter boxes share: testers' notes and contributors' ideas.
// The one key that opens them is not here: only its fingerprint is, and that can't be turned back into the key.
const KEY_SHA256 = '2f8dcc0a7d7696aa08107ce1e8ee8bbdcbd9ed5251fa791084aabeb635cccd92';

export const words = (value, longest) => (typeof value === 'string' ? value.trim().slice(0, longest) : '');

export async function hasKey(request) {
  const key = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1] ?? '';
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('') === KEY_SHA256;
}

export const answer = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });

export const isOwnPage = (request) => request.headers.get('origin') === new URL(request.url).origin;

/** Counts what one visitor sends in a day. Never stored. */
export const clientOf = (request) => request.headers.get('cf-connecting-ip') ?? '';

/** `body` is undefined when it isn't JSON. */
export async function readBody(request, largest) {
  if (Number(request.headers.get('content-length')) > largest) return { tooLong: true };
  const raw = await request.text();
  if (raw.length > largest) return { tooLong: true };
  try {
    return { body: JSON.parse(raw) };
  } catch {
    return {};
  }
}
