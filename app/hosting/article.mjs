// Fetches the words of a public web page, so a visitor can match an article by its link. A browser may not read other sites itself.
// The words go straight back to the visitor. Neither the link nor the words are kept or logged.

const LARGEST = 3_000_000;
/** As much as the matcher reads. */
const LONGEST = 40_000;
const PATIENCE = 10_000;

const answer = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });

/** Only ordinary public addresses: a named site, over https, on the usual port. */
export function publicPage(text) {
  let url;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  const { protocol, hostname, port, username, password } = url;
  if (protocol === 'http:') url.protocol = 'https:';
  else if (protocol !== 'https:') return null;
  if (port || username || password) return null;
  // Has a dot and ends in letters, so no numbers, "localhost" or machine names
  if (!/^(?=.{4,253}$)([a-z0-9-]+\.)+[a-z][a-z0-9-]+$/.test(hostname) || /\.(local|internal|localhost|home|lan|test|invalid|example|arpa)$/.test(hostname)) return null;
  // Never this website's own family of sites
  if (/(^|\.)continuami\.(com|app)$/.test(hostname)) return null;
  return url;
}

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', hellip: '…' };
export const decoded = (text) =>
  text.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|(\w{2,8}));/gi, (whole, hex, number, name) => {
    const code = hex ? parseInt(hex, 16) : Number(number);
    if (name) return NAMED[name] ?? whole;
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });

/** The paragraphs inside the article if the page marks one, otherwise all its paragraphs. */
export async function wordsOf(page, Rewriter = HTMLRewriter) {
  const all = [];
  const marked = [];
  let title = '';
  let inside = 0;
  let current = null;
  let size = 0;
  const paragraph = {
    element(element) {
      const mine = (current = { text: '', marked: inside > 0 });
      element.onEndTag(() => {
        const text = decoded(mine.text).replace(/\s+/g, ' ').trim();
        // Shorter ones are mostly buttons, dates and captions
        if (text.length > 40 && size < LONGEST) {
          size += text.length;
          all.push(text);
          if (mine.marked) marked.push(text);
        }
        if (current === mine) current = null;
      });
    },
    text(chunk) {
      if (current) current.text += chunk.text;
    },
  };
  const result = new Rewriter()
    .on('head > title', { text: (chunk) => void (title.length < 300 && (title += chunk.text)) })
    .on('article, [itemprop="articleBody"]', {
      element(element) {
        inside++;
        element.onEndTag(() => void inside--);
      },
    })
    .on('p, h2', paragraph)
    .transform(page);
  const reader = result.body.getReader();
  let read = 0;
  for (let part; !(part = await reader.read()).done; ) {
    read += part.value.length;
    if (read > LARGEST) {
      await reader.cancel();
      break;
    }
  }
  const chosen = marked.join('').length > 600 ? marked : all;
  return { title: decoded(title).replace(/\s+/g, ' ').trim(), text: [...new Set(chosen)].join('\n') };
}

/** `box` counts requests, so nobody can use this as a machine for fetching pages: mayFetch(sender). */
export async function answerArticle(request, box) {
  const url = new URL(request.url);
  if (request.method !== 'POST') return answer({ error: 'Not here' }, 405);
  if (request.headers.get('origin') !== url.origin) return answer({ error: 'Only for the museum itself' }, 403);
  const raw = await request.text();
  let page = null;
  try {
    page = raw.length < 3000 && publicPage(JSON.parse(raw).url);
  } catch {
    // Not JSON
  }
  if (!page) return answer({ error: 'Not a link the museum can open' }, 400);
  if (!(await box.mayFetch(request.headers.get('cf-connecting-ip') ?? ''))) return answer({ error: 'Enough links for today' }, 429);
  try {
    const signal = AbortSignal.timeout(PATIENCE);
    let response;
    for (let hops = 0; hops < 5; hops++) {
      response = await fetch(page, { redirect: 'manual', signal, headers: { accept: 'text/html', 'accept-language': 'en', 'user-agent': 'MuseumOfHumanIdeas/1.0 (a visitor asked for this page)' } });
      const next = response.status >= 300 && response.status < 400 && response.headers.get('location');
      if (!next) break;
      // Every step has to pass the same test
      page = publicPage(new URL(next, page).href);
      if (!page) return answer({ error: 'Not a link the museum can open' }, 400);
    }
    if (!response.ok || !/^text\/html|xhtml/.test(response.headers.get('content-type') ?? '')) return answer({ error: 'The page didn’t open' }, 502);
    const words = await wordsOf(response);
    return words.text.length > 300 ? answer(words) : answer({ error: 'Too few words' }, 422);
  } catch {
    return answer({ error: 'The page didn’t open' }, 502);
  }
}
