/** Made by tools/build_reader.py. All numbers are lines of the book's text, counted from 0. */
export type BookIndex = {
  files: string[];
  lines: number;
  /** First and last line of the book itself in each file, without the publisher's front and back pages. */
  parts: [number, number][];
  edition: 'Project Gutenberg' | 'Standard Ebooks' | 'Public domain';
  translator?: string | null;
  sourceUrl: string;
  /** Where the heading starts, where it ends, and the chapter's name. */
  chapters: [number, number, string][];
  /** The line where each idea's passage starts, by card ID. */
  places: Record<string, number>;
  /** Lines that belong to the printed page, not to the text. */
  skip?: [number, number][];
};

export type Page = { from: number; to: number; chapter: number; /** The chapter starts here. */ opens: boolean };

export type Block = {
  /** First line, and the line after the last. */
  from: number;
  to: number;
  kind: 'prose' | 'verse' | 'table' | 'break';
  text: string;
};

export type FullText = { index: BookIndex; lines: string[]; pages: Page[] };

/** About as much as a reader scrolls through in three or four minutes. */
const PAGE = 5000;

export function openText(index: BookIndex, texts: string[]): FullText | null {
  const lines = texts.flatMap((text) => text.replace(/^\uFEFF/, '').split(/\r?\n/));
  // The list of chapters and the text come from different downloads, so they must fit each other
  return lines.length === index.lines ? { index, lines, pages: paginate(index, lines) } : null;
}

function paginate(index: BookIndex, lines: string[]): Page[] {
  const pages: Page[] = [];
  const hidden = new Set((index.skip ?? []).flatMap(([a, b]) => Array.from({ length: b - a }, (_, i) => a + i)));
  const sizeOf = (i: number) => (hidden.has(i) ? 0 : lines[i]!.length);
  index.chapters.forEach(([start, body], chapter) => {
    const part = index.parts.find(([a, b]) => start >= a && start < b) ?? index.parts[index.parts.length - 1]!;
    const end = Math.min(index.chapters[chapter + 1]?.[0] ?? Infinity, part[1]);
    let left = 0;
    for (let i = body; i < end; i++) left += sizeOf(i);
    let from = start;
    let size = 0;
    for (let i = body; i < end; i++) {
      size += sizeOf(i);
      left -= sizeOf(i);
      if (size >= PAGE && left > PAGE / 3 && !lines[i]!.trim()) {
        pages.push({ from, to: i, chapter, opens: from === start });
        from = i;
        size = 0;
      }
    }
    pages.push({ from, to: end, chapter, opens: from === start });
  });
  return pages;
}

/** The page a line is on. */
export function pageOf(pages: Page[], line: number): number {
  let low = 0;
  let high = pages.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (pages[middle]!.from <= line) low = middle;
    else high = middle - 1;
  }
  return low;
}

export function blocksOf({ index, lines }: FullText, page: Page, passage?: number): Block[] {
  const start = page.opens ? index.chapters[page.chapter]![1] : page.from;
  return blocksIn(lines, start, page.to, index.skip).flatMap((block) => {
    // A speech in an epic can run to a hundred lines, so the passage starts a block of its own
    if (block.kind !== 'verse' || passage === undefined || passage < block.from + 4 || passage >= block.to) return [block];
    const cut = passage - block.from;
    const verse = block.text.split('\n');
    // Lines with nothing but a print mark are left out of the text, and then the two can't be matched
    if (verse.length !== block.to - block.from) return [block];
    return [{ ...block, to: passage, text: verse.slice(0, cut).join('\n') }, { ...block, from: passage, text: verse.slice(cut).join('\n') }];
  });
}

export function blocksIn(lines: string[], start: number, end: number, skip: [number, number][] = []): Block[] {
  const hidden = skip.filter(([a, b]) => b > start && a < end);
  const isHidden = (i: number) => hidden.some(([a, b]) => i >= a && i < b);
  const blocks: Block[] = [];
  for (let i = start; i < end; ) {
    if (!lines[i]!.trim() || isHidden(i)) {
      i++;
      continue;
    }
    let to = i + 1;
    while (to < end && lines[to]!.trim() && !isHidden(to)) to++;
    const block = shape(lines.slice(i, to));
    if (block) blocks.push({ from: i, to, ...block });
    i = to;
  }
  return blocks;
}

/** Marks for things that only the printed book had: page numbers and pictures. */
const PRINT = /\[(?:Pg|Page|p\.) ?[\divxlc]+\]|\{[\divxlc]+\}|\[Illustration[^\]]*\]/gi;

function shape(raw: string[]): Pick<Block, 'kind' | 'text'> | null {
  const whole = raw.join('\n').replace(PRINT, '');
  const lines = whole.split('\n').map((line) => line.trimEnd()).filter((line) => line.trim());
  if (!lines.length) return null;
  const text = lines.map((line) => line.trim()).join(' ');
  if (/^[\s*·•.—_-]+$/.test(text)) return /[*·•]/.test(text) || text.length > 4 ? { kind: 'break', text: '' } : null;

  const indents = lines.map((line) => line.length - line.trimStart().length);
  const margin = Math.min(...indents);
  const inner = lines.map((line) => line.slice(margin));
  const columns = inner.filter((line) => /\S {3,}\S|\S\s*\|\s*\S|\.{5,}|-{8,}/.test(line)).length;
  if (columns >= 2 && columns >= lines.length / 2) return { kind: 'table', text: inner.join('\n') };

  // Prose fills its lines; verse ends them where the poet did
  const longest = Math.max(...lines.map((line) => line.trim().length));
  const uneven = lines.length > 1 && (longest < 50 || (margin >= 2 && longest < 58) || (margin >= 2 && lines.slice(0, -1).some((line) => line.trim().length < longest * 0.72)));
  if (uneven) return { kind: 'verse', text: inner.map((line) => '\u2003'.repeat(Math.min(4, Math.floor((line.length - line.trimStart().length) / 2))) + line.trim()).join('\n') };
  return { kind: 'prose', text: text.replace(/ {2,}/g, ' ') };
}

/** Splits `plain _italic_ plain` into runs. */
export function runsOf(text: string): { text: string; italic: boolean }[] {
  return text
    .split(/(_[^_]+_)/)
    .filter(Boolean)
    .map((run) => (/^_[^_]+_$/.test(run) ? { text: run.slice(1, -1), italic: true } : { text: run.replace(/_/g, ''), italic: false }));
}

/** Project Gutenberg asks for this sentence wherever one of its books is opened. */
export const noticeOf = (text: FullText) =>
  text.index.edition === 'Project Gutenberg' ? licenceOf(text).find((b) => /This ebook is for the use of anyone/i.test(b.text))?.text.replace(/_/g, '') : undefined;

/** The publisher's own pages about this edition: its credits, and the full licence. */
export function licenceOf({ index, lines }: FullText): Block[] {
  const first = index.parts[0]!;
  const last = index.parts[index.parts.length - 1]!;
  if (index.edition === 'Project Gutenberg') return [...blocksIn(lines, 0, first[0] - 1), ...blocksIn(lines, last[1] + 1, lines.length)];
  if (index.edition === 'Public domain') return [];
  const imprint = lines.lastIndexOf('Imprint', first[0]);
  return [...blocksIn(lines, imprint + 1, first[0]), ...blocksIn(lines, last[1], lines.length)];
}
