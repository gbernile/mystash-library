import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { InferenceSession, Tensor } from 'onnxruntime-node';

const MAX_TOKENS = 200;
const BATCH = 64;

/** Splits text the way the model was trained on (BERT, lower case): words and punctuation, then known pieces. */
export function tokenizer(vocabulary: string[]) {
  const ids = new Map(vocabulary.map((piece, id) => [piece, id]));
  const unknown = ids.get('[UNK]')!;
  const pieces = (word: string): number[] => {
    const found: number[] = [];
    const letters = [...word];
    if (letters.length > 100) return [unknown];
    for (let start = 0; start < letters.length; ) {
      let end = letters.length;
      let id: number | undefined;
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
  return (text: string) => {
    const plain = text.toLowerCase().normalize('NFD').replace(/\p{Mn}/gu, '');
    const words = plain.match(/[\p{P}$+<=>^`|~]|[^\s\p{P}$+<=>^`|~]+/gu) ?? [];
    return [ids.get('[CLS]')!, ...words.flatMap(pieces).slice(0, MAX_TOKENS - 2), ids.get('[SEP]')!];
  };
}

/** Turns texts into vectors of length 1 whose dot product says how close the meanings are. */
export async function loadModel(folder: string) {
  const session = await InferenceSession.create(join(folder, 'model.onnx'));
  const tokens = tokenizer(readFileSync(join(folder, 'vocab.txt'), 'utf8').trimEnd().split('\n'));

  return async (texts: string[]): Promise<Float32Array[]> => {
    const result: Float32Array[] = new Array(texts.length);
    // Texts of a similar length together, so little time goes into padding
    const queue = texts.map((text, index) => ({ index, ids: tokens(text) })).sort((a, b) => a.ids.length - b.ids.length);
    for (let at = 0; at < queue.length; at += BATCH) {
      const batch = queue.slice(at, at + BATCH);
      const width = batch.at(-1)!.ids.length;
      const size = batch.length * width;
      const ids = new BigInt64Array(size);
      const mask = new BigInt64Array(size);
      batch.forEach((item, row) =>
        item.ids.forEach((id, column) => {
          ids[row * width + column] = BigInt(id);
          mask[row * width + column] = 1n;
        }),
      );
      const tensor = (data: BigInt64Array) => new Tensor('int64', data, [batch.length, width]);
      const output = await session.run({ input_ids: tensor(ids), attention_mask: tensor(mask), token_type_ids: tensor(new BigInt64Array(size)) });
      const { data, dims } = output[session.outputNames[0]!]!;
      const depth = dims[2]!;
      batch.forEach((item, row) => {
        const vector = new Float32Array(depth);
        for (let t = 0; t < item.ids.length; t++) for (let d = 0; d < depth; d++) vector[d]! += (data as Float32Array)[(row * width + t) * depth + d]!;
        const length = Math.hypot(...vector);
        result[item.index] = vector.map((x) => x / length);
      });
    }
    return result;
  };
}
