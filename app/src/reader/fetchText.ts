import { LIBRARY_BASE } from '../config';
import { readCached, writeCached } from '../content/deviceCache';
import { openText, type BookIndex, type FullText } from './text';

async function download(path: string, options?: RequestInit): Promise<string> {
  const response = await fetch(`${LIBRARY_BASE}/${path}`, options);
  if (!response.ok) throw new Error(`${response.status} for ${path}`);
  return response.text();
}

async function readSaved(bookId: string): Promise<{ index: string; texts: string[] } | null> {
  const index = await readCached(`books/reader/${bookId}.json`);
  if (!index) return null;
  const texts = await Promise.all((JSON.parse(index) as BookIndex).files.map((file) => readCached(`books/${file}`)));
  return texts.every((text) => text !== null) ? { index, texts } : null;
}

const build = (index: string, texts: string[]) => openText(JSON.parse(index) as BookIndex, texts);

/** The whole book. Once opened, it stays on the phone and opens without a connection. */
async function load(bookId: string): Promise<FullText> {
  const saved = await readSaved(bookId).catch(() => null);
  const open = saved && build(saved.index, saved.texts);
  if (open) {
    refresh(bookId, saved.index).catch(() => {});
    return open;
  }
  return fetchAll(bookId, await download(`books/reader/${bookId}.json`));
}

async function fetchAll(bookId: string, index: string): Promise<FullText> {
  const { files } = JSON.parse(index) as BookIndex;
  const texts = await Promise.all(files.map((file) => download(`books/${file}`)));
  const open = build(index, texts);
  if (!open) throw new Error(`The text of ${bookId} doesn’t fit its list of chapters`);
  files.forEach((file, i) => writeCached(`books/${file}`, texts[i]!));
  writeCached(`books/reader/${bookId}.json`, index);
  return open;
}

/** Gets a corrected text for next time, without disturbing the one being read. */
async function refresh(bookId: string, saved: string) {
  const index = await download(`books/reader/${bookId}.json`, { cache: 'no-cache' });
  if (index !== saved) await fetchAll(bookId, index);
}

/** Books are large, so only the last one stays in memory. */
let latest: { bookId: string; text: Promise<FullText> } | null = null;

export function fullText(bookId: string): Promise<FullText> {
  if (latest?.bookId !== bookId) {
    const text = load(bookId);
    latest = { bookId, text };
    text.catch(() => {
      if (latest?.text === text) latest = null;
    });
  }
  return latest!.text;
}
