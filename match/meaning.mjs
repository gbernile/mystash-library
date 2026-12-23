// Finds the ideas closest in meaning to a text. Runs in the visitor's browser (worker.mjs), and in node to prepare the ideas (prepare.mjs).
// Plain JavaScript with no build step, so both run the same code.

export const DEPTH = 384;
const MAX_TOKENS = 200;
/** Enough for a long article. More would only make the visitor wait. */
const LONGEST = 40_000;
const PASSAGE = 900;

/** Splits text the way the model was trained on (BERT, lower case): words and punctuation, then known pieces. */
export function tokenizer(vocabulary) {
  const ids = new Map(vocabulary.map((piece, id) => [piece, id]));
  const unknown = ids.get('[UNK]');
  const pieces = (word) => {
    const found = [];
    const letters = [...word];
    if (letters.length > 100) return [unknown];
    for (let start = 0; start < letters.length; ) {
      let end = letters.length;
      let id;
      for (; end > start; end--) {
        id = ids.get((start ? '##' : '') + letters.slice(start, end).join(''));
        if (id !== undefined) break;
      }
      if (id === undefined) return [unknown];
      found.push(id);
      start = end;
    }
    return found;
  };
  return (text) => {
    const plain = text.toLowerCase().normalize('NFD').replace(/\p{Mn}/gu, '');
    const words = plain.match(/[\p{P}$+<=>^`|~]|[^\s\p{P}$+<=>^`|~]+/gu) ?? [];
    return [ids.get('[CLS]'), ...words.flatMap(pieces).slice(0, MAX_TOKENS - 2), ids.get('[SEP]')];
  };
}

const unit = (vector) => {
  const length = Math.hypot(...vector) || 1;
  return vector.map((x) => x / length);
};

/** Turns one text into a vector of length 1. `ort` is ONNX Runtime Web. */
export async function reader(ort, model, vocabulary) {
  const session = await ort.InferenceSession.create(model);
  const tokens = tokenizer(vocabulary.trimEnd().split('\n'));
  return async (text) => {
    const ids = tokens(text);
    const tensor = (value) => new ort.Tensor('int64', BigInt64Array.from(ids, value), [1, ids.length]);
    const output = await session.run({ input_ids: tensor((id) => BigInt(id)), attention_mask: tensor(() => 1n), token_type_ids: tensor(() => 0n) });
    const { data } = output[session.outputNames[0]];
    const sum = new Float32Array(DEPTH);
    for (let at = 0; at < data.length; at++) sum[at % DEPTH] += data[at];
    return unit(sum);
  };
}

/** The two readings of an idea that are averaged: what it says, and what it suggests doing. */
export const readings = (card) => [`${card.headline}. ${card.insight}`, `${card.headline}. ${card.takeaway}`];

/** Small whole numbers, a quarter of the size. 400 keeps nearly every value within a byte. */
export const pack = (vectors) => Int8Array.from(unit(vectors[0].map((x, i) => x + vectors[1][i])), (x) => Math.max(-127, Math.min(127, Math.round(x * 400))));

/** Paragraphs of a sensible length: short lines join the next, long ones split between sentences. */
export function passagesOf(text) {
  const passages = [];
  let open = '';
  for (const line of text.slice(0, LONGEST).split(/\n+/)) {
    for (const sentence of line.trim().match(/.+?(?:[.!?…]["”’)]*(?=\s|$)|$)/gu) ?? []) {
      if (open && open.length + sentence.length > PASSAGE) {
        passages.push(open);
        open = '';
      }
      open += (open ? ' ' : '') + sentence.trim();
    }
    if (open.length > 60) {
      passages.push(open);
      open = '';
    }
  }
  if (open) passages.push(open);
  return passages;
}

/**
 * Leaves out names and numbers inside sentences: in a news story they drown what it is about.
 * Only good as a second try, because a name can also carry the meaning.
 */
export const withoutNames = (text) =>
  text
    .replace(/\([^)]*\)/g, ' ')
    .replace(/(?<=^|[\p{Ll}\d,;–-]\s)(?:(?:U\.S\.|\p{Lu}[\p{L}’'.-]*)(?:[ ,]+(?:and |of )?(?=\p{Lu}))?)+/gu, ' ')
    .replace(/\d[\d–.,-]*(?:st|nd|rd|th)?/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Takes away what all ideas have in common, so that what sets each one apart counts. */
export function prepare(packed) {
  const count = packed.length / DEPTH;
  const mean = new Float32Array(DEPTH);
  for (let at = 0; at < packed.length; at++) mean[at % DEPTH] += packed[at] / 400 / count;
  const ideas = new Float32Array(packed.length);
  for (let i = 0; i < count; i++) {
    let length = 0;
    for (let d = 0; d < DEPTH; d++) length += (ideas[i * DEPTH + d] = packed[i * DEPTH + d] / 400 - mean[d]) ** 2;
    length = Math.sqrt(length) || 1;
    for (let d = 0; d < DEPTH; d++) ideas[i * DEPTH + d] /= length;
  }
  return { ideas, mean };
}

/**
 * How well each idea fits: the closest passage counts most, then the whole text, then the three closest passages.
 * `whole` is the text read in one go. Returns, for every idea, its score and the number of its closest passage.
 */
export function compare({ ideas, mean }, passages, whole) {
  const count = ideas.length / DEPTH;
  const near = (vector) => {
    const query = unit(vector.map((x, d) => x - mean[d]));
    const result = new Float32Array(count);
    for (let i = 0; i < count; i++) for (let d = 0; d < DEPTH; d++) result[i] += query[d] * ideas[i * DEPTH + d];
    return result;
  };
  const each = passages.map(near);
  const all = whole && near(whole);
  return Array.from({ length: count }, (_, idea) => {
    const best = each.map((scores, passage) => ({ score: scores[idea], passage })).sort((a, b) => b.score - a.score);
    if (!all) return { idea, ...best[0] };
    const three = best.slice(0, 3);
    return { idea, passage: best[0].passage, score: 0.4 * best[0].score + 0.4 * all[idea] + (0.2 * three.reduce((sum, { score }) => sum + score, 0)) / three.length };
  });
}
