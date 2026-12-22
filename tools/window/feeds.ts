import type { Story } from '../../app/src/sources/types.ts';

export type Feed = { source: string; url: string };

/** A story as the feed gave it. The summary is used for matching and is never published. */
export type FeedStory = Story & { summary: string; date: string };

/**
 * Calm, idea-friendly sections, not breaking news. Health and politics are left out on purpose:
 * too many of their stories would sit badly under an old idea.
 */
const BBC = ['business', 'technology', 'science_and_environment', 'education', 'entertainment_and_arts'];
const CONVERSATION: Record<string, string[]> = {
  us: ['arts', 'business', 'education', 'ethics', 'environment', 'technology'],
  uk: ['arts', 'business', 'education', 'environment', 'technology'],
  ca: ['arts', 'business', 'education', 'environment', 'technology'],
  au: ['arts', 'business', 'education', 'environment', 'technology'],
  nz: ['arts', 'business', 'education', 'environment'],
  africa: ['arts', 'business', 'education', 'environment', 'technology'],
};
/** Magazines and public radio. Each was tested on ten weeks of its stories; NASA and MIT News matched too loosely. */
const OTHERS: Feed[] = [
  { source: 'Greater Good', url: 'https://greatergood.berkeley.edu/site/rss' },
  { source: 'Nautilus', url: 'https://nautil.us/feed' },
  { source: 'Literary Hub', url: 'https://lithub.com/feed/' },
  { source: 'JSTOR Daily', url: 'https://daily.jstor.org/feed/' },
  { source: 'Open Culture', url: 'https://www.openculture.com/feed' },
  { source: 'Aeon', url: 'https://aeon.co/feed.rss' },
  { source: 'Psyche', url: 'https://psyche.co/feed.rss' },
  { source: 'Quanta Magazine', url: 'https://www.quantamagazine.org/feed/' },
  ...['history', 'science-nature', 'arts-culture', 'innovation'].map((section) => ({
    source: 'Smithsonian Magazine',
    url: `https://www.smithsonianmag.com/rss/${section}/`,
  })),
  // Business, science, education, books
  ...[1006, 1007, 1013, 1032].map((id) => ({ source: 'NPR', url: `https://feeds.npr.org/${id}/rss.xml` })),
];

export const FEEDS: Feed[] = [
  ...BBC.map((section) => ({ source: 'BBC News', url: `https://feeds.bbci.co.uk/news/${section}/rss.xml` })),
  ...Object.entries(CONVERSATION).flatMap(([edition, sections]) =>
    sections.map((section) => ({ source: 'The Conversation', url: `https://theconversation.com/${edition}/${section}/articles.atom` })),
  ),
  ...OTHERS,
];

/** Feeds may hold older pieces; the window is about today's world. */
export const MAX_AGE = 14 * 24 * 60 * 60 * 1000;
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
export function parseFeed(xml: string, source: string, now = Date.now()): FeedStory[] {
  const entries = xml.match(/<(item|entry)(?:\s[^>]*)?>[\s\S]*?<\/\1>/gi) ?? [];
  return entries.flatMap((entry) => {
    const title = plain(inside(entry, 'title'));
    const atomLink = (entry.match(/<link\s[^>]*>/gi) ?? []).find((tag) => !/\srel=/i.test(tag) || /\srel="alternate"/i.test(tag));
    const url = inside(entry, 'link').trim() || decode(/\shref="([^"]+)"/i.exec(atomLink ?? '')?.[1] ?? '');
    const date = Date.parse(inside(entry, 'pubDate', 'published', 'updated', 'dc:date').trim());
    if (!title || !/^https:\/\//i.test(url) || !(now - date <= MAX_AGE)) return [];
    const summary = plain(inside(entry, 'description', 'summary', 'content', 'content:encoded')).slice(0, SUMMARY_LENGTH);
    return [{ id: url, title, summary, source, url, date: new Date(Math.min(date, now)).toISOString() }];
  });
}
