// Reads the visitor's text beside the page, so the museum stays quick. The text never leaves this file: nothing here sends anything.
import * as ort from './ort.wasm.min.mjs';
import { compare, passagesOf, prepare, reader } from './meaning.mjs';

// One thread: more need a page that is closed off from TED's and YouTube's players
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL('./', import.meta.url).href;

async function fetched(name, progress) {
  const response = await fetch(new URL(name, import.meta.url));
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  if (!progress) return response;
  const parts = [];
  let size = 0;
  for await (const part of streamOf(response.body)) {
    parts.push(part);
    progress((size += part.length));
  }
  return new Response(new Blob(parts));
}

/** Safari can't loop over a stream itself. */
async function* streamOf(body) {
  const from = body.getReader();
  for (let part; !(part = await from.read()).done; ) yield part.value;
}

let ready;
async function start() {
  const { model, vocabulary, ideas, size, books } = await (await fetched('files.json')).json();
  const [bytes, words, packed] = await Promise.all([
    fetched(model, (done) => postMessage({ fetched: Math.min(1, done / size) })).then((r) => r.arrayBuffer()),
    fetched(vocabulary).then((r) => r.text()),
    fetched(ideas).then((r) => r.arrayBuffer()),
  ]);
  return { read: await reader(ort, bytes, words), library: prepare(new Int8Array(packed)), books };
}

onmessage = async ({ data: { job, text } }) => {
  try {
    const { read, library, books } = await (ready ??= start());
    const passages = passagesOf(text);
    const vectors = [];
    for (const passage of passages) {
      vectors.push(await read(passage));
      postMessage({ job, read: vectors.length / passages.length });
    }
    const scores = compare(library, vectors, passages.length > 1 ? await read(passages.join(' ')) : null);
    let first = 0;
    const closest = books.map(({ id, count }) => {
      const best = scores.slice(first, first + count).reduce((a, b) => (b.score > a.score ? b : a));
      const found = { book: id, index: best.idea - first, score: best.score, passage: passages[best.passage] };
      first += count;
      return found;
    });
    // One idea from each book, so that no book fills the list
    postMessage({ job, found: closest.sort((a, b) => b.score - a.score).slice(0, 8), alone: passages.length < 2 });
  } catch (error) {
    ready = undefined;
    postMessage({ job, failed: String(error) });
  }
};
