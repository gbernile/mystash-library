import { getLlama, LlamaLogLevel, type Token } from 'node-llama-cpp';

const TASK = `You check matches between short ideas from classic books and today's news stories, for a museum app. A reader sees the idea and, beside it, the headline. The match is good only if a thoughtful reader would see at once why they belong together: both are about the same subject, or the story is a clear modern case of the idea. It is bad if they only share a word used in different senses ("depression", "deep", "light"), a broad field (both about nature, both about books), or a mood, or if you must invent the connection.`;

export type Question = { headline: string; insight: string; title: string; summary: string };

/** Text from a feed must not be able to end its turn and write the rest of the conversation. */
const quoted = (text: string) => text.replace(/<\|?[a-z_]+\|?>/gi, ' ');

const conversation = (q: Question) =>
  `<|turn>system\n${TASK}<turn|>\n<|turn>user\nIdea: ${quoted(q.headline)}\n${quoted(q.insight)}\n\nNews story: ${quoted(q.title)}\n${quoted(q.summary.slice(0, 350))}\n\nIs the news story truly about the same thing as the idea? Answer Yes or No.<turn|>\n<|turn>model\n`;

/**
 * A small language model (Gemma 4 E4B) that reads an idea and a story and says how surely they belong
 * together: above 0 leans to yes, below 0 to no, about 7 either way at most. It writes no text.
 */
export async function loadJudge(file: string) {
  const llama = await getLlama({ gpu: false, build: 'never', logLevel: LlamaLogLevel.error });
  const model = await llama.loadModel({ modelPath: file });
  const context = await model.createContext({ contextSize: 2048 });
  const sequence = context.getSequence();
  const [yes, no] = ['Yes', 'No'].map((word) => model.tokenize(word)[0]!) as [Token, Token];
  let before: Token[] = [];

  return async (question: Question) => {
    const start = model.tokens.bos === null ? [] : [model.tokens.bos];
    const tokens = [...start, ...model.tokenize(conversation(question), true)];
    // The task is the same every time, so only what differs from the last question is read
    let same = 0;
    while (same < before.length && same < tokens.length - 1 && before[same] === tokens[same]) same++;
    await sequence.eraseContextTokenRanges([{ start: same, end: sequence.nextTokenIndex }]);
    const rest = tokens.slice(sequence.nextTokenIndex);
    const answer = await sequence.controlledEvaluate(rest.map((token, i) => (i === rest.length - 1 ? [token, { generateNext: { probabilities: true } }] : token)));
    before = tokens;
    const chances = answer.at(-1)?.next.probabilities;
    const [y, n] = [chances?.get(yes) ?? 0, chances?.get(no) ?? 0];
    const sure = y / (y + n + 1e-9);
    return Math.log((sure + 1e-3) / (1 - sure + 1e-3));
  };
}
