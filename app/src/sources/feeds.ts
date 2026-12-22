import type { Story } from './types';

export type Feed = { source: string; url: string };

/**
 * Calm, idea-friendly sections, not breaking news. `catalog.json` can replace this list with its
 * own `feeds`, so a feed that closes doesn't need a new version of the app.
 */
export const FEEDS: Feed[] = [
  { source: 'BBC News', url: 'https://feeds.bbci.co.uk/news/business/rss.xml' },
  { source: 'BBC News', url: 'https://feeds.bbci.co.uk/news/technology/rss.xml' },
  { source: 'BBC News', url: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml' },
  { source: 'BBC News', url: 'https://feeds.bbci.co.uk/news/education/rss.xml' },
  { source: 'BBC News', url: 'https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml' },
  { source: 'The Conversation', url: 'https://theconversation.com/global/home-page.atom' },
  { source: 'The Conversation', url: 'https://theconversation.com/us/arts/articles.atom' },
  { source: 'The Conversation', url: 'https://theconversation.com/us/business/articles.atom' },
  { source: 'The Conversation', url: 'https://theconversation.com/us/ethics/articles.atom' },
  { source: 'The Conversation', url: 'https://theconversation.com/us/education/articles.atom' },
  { source: 'The Conversation', url: 'https://theconversation.com/uk/arts/articles.atom' },
  { source: 'The Conversation', url: 'https://theconversation.com/uk/business/articles.atom' },
  { source: 'The Conversation', url: 'https://theconversation.com/uk/technology/articles.atom' },
];

/** Feeds may hold older pieces; the window is about today's world. */
const MAX_AGE = 14 * 24 * 60 * 60 * 1000;
/** Enough of the opening to tell what a piece is about. The rest is never kept. */
const SUMMARY_LENGTH = 700;

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decode(text: string) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
    if (name[0] !== '#') return NAMED[name.toLowerCase()] ?? whole;
    const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });
}

/** The text inside the first of these tags, as the feed wrote it. */
function inside(xml: string, ...tags: string[]) {
  for (const tag of tags) {
    const found = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i').exec(xml)?.[1];
    if (found === undefined) continue;
    const cdata = /^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/.exec(found);
    return cdata ? cdata[1]! : decode(found);
  }
  return '';
}

/** Turns a feed's HTML into plain words. */
function plain(html: string) {
  const text = html.replace(/<(figure|script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ');
  return decode(text).replace(/\s+/g, ' ').trim();
}

/** Reads an RSS or Atom feed. Anything without a title and a safe link is skipped. */
export function parseFeed(xml: string, source: string, now = Date.now()): Story[] {
  const entries = xml.match(/<(item|entry)(?:\s[^>]*)?>[\s\S]*?<\/\1>/gi) ?? [];
  return entries.flatMap((entry) => {
    const title = plain(inside(entry, 'title'));
    const atomLink = (entry.match(/<link\s[^>]*>/gi) ?? []).find((tag) => !/\srel=/i.test(tag) || /\srel="alternate"/i.test(tag));
    const url = inside(entry, 'link').trim() || decode(/\shref="([^"]+)"/i.exec(atomLink ?? '')?.[1] ?? '');
    const date = Date.parse(inside(entry, 'pubDate', 'published', 'updated').trim());
    if (!title || !/^https:\/\//i.test(url) || now - date > MAX_AGE) return [];
    const summary = plain(inside(entry, 'description', 'summary', 'content')).slice(0, SUMMARY_LENGTH);
    return [{ id: url, title, summary, source, url }];
  });
}
