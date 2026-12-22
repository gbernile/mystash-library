import { getLlama, LlamaLogLevel, type Token } from 'node-llama-cpp';

const FITS = `You check matches between short ideas from classic books and today's news stories, for a museum app. A reader sees the idea and, beside it, the headline. Be strict: most pairs handed to you share only a word used in different senses, a broad field (both about nature, both about books, both about school) or a mood, and those are bad matches. A match is good only if the point of the idea itself applies to what the story reports, so that a thoughtful reader would see at once why they belong together.

First write one sentence of at most 35 words: the idea's own point, and whether this particular story bears on that point or only on its topic. Then give the verdict, Yes or No.`;

const LEAVE_OUT = `You decide which news stories may appear in a calm museum app, which must never seem to take a side. Leave out a story if it is about party politics: parties, politicians, elections, parliaments, governments' budgets, or laws and court rulings that political sides fight over (tax, migration, religion, welfare). Leave it out too if it is about war, crime, or people dying or suffering. Everything else may appear: science, nature, climate research, schools, work, money advice, health, history, books and the arts, even when a story mentions a government or public money in passing.`;

/** Longest reason the judge may write, in tokens; most take about 30. */
const REASON = 70;

export type Idea = { headline: string; insight: string };
export type Story = { title: string; summary: string };

/** Text from a feed must not be able to end its turn and write the rest of the conversation. */
export const quoted = (text: string) => text.replace(/<\|?[a-z_]+\|?>/gi, ' ');

const news = ({ title, summary }: Story) => `News story: ${quoted(title)}\n${quoted(summary.slice(0, 350))}`;
/** The empty thought channel tells the model to answer straight away. */
const conversation = (task: string, question: string, start = '') =>
  `<|turn>system\n${task}<turn|>\n<|turn>user\n${question}<turn|>\n<|turn>model\n<|channel>thought\n<channel|>${start}`;

/**
 * A language model (Gemma 4 26B A4B) that runs on this machine and answers two questions with how sure it
 * is of a yes, from 0 to 1. Before it says whether an idea and a story belong together it writes one
 * sentence about why. That sentence is what makes it reliable, and is then thrown away.
 */
export async function loadJudge(file: string) {
  const llama = await getLlama({ gpu: false, build: 'never', logLevel: LlamaLogLevel.error });
  const model = await llama.loadModel({ modelPath: file });
  const context = await model.createContext({ contextSize: 2048 });
  const sequence = context.getSequence();
  const start = model.tokens.bos === null ? [] : [model.tokens.bos];
  const verdict = model.tokenize('\nVerdict:');
  let before: Token[] = [];

  /** Keeps what the model has already read of these tokens and returns the rest, one at least. */
  const unread = async (tokens: Token[]) => {
    let same = 0;
    while (same < before.length && same < tokens.length - 1 && before[same] === tokens[same]) same++;
    await sequence.eraseContextTokenRanges([{ start: same, end: sequence.nextTokenIndex }]);
    before = tokens;
    return tokens.slice(sequence.nextTokenIndex);
  };

  const yes = async (tokens: Token[], [y, n]: [string, string]) => {
    const rest = await unread(tokens);
    const answer = await sequence.controlledEvaluate(rest.map((token, i) => (i === rest.length - 1 ? [token, { generateNext: { probabilities: true } }] : token)));
    const chances = answer.at(-1)?.next.probabilities;
    const [a, b] = [y, n].map((word) => chances?.get(model.tokenize(word)[0]!) ?? 0) as [number, number];
    return a / (a + b + 1e-9);
  };

  return {
    async fits(idea: Idea, story: Story) {
      const question = `Idea: ${quoted(idea.headline)}\n${quoted(idea.insight)}\n\n${news(story)}`;
      const tokens = [...start, ...model.tokenize(conversation(FITS, question, "The idea's point is"), true)];
      const reason: Token[] = [];
      for await (const token of sequence.evaluate(await unread(tokens), { temperature: 0 })) {
        if (model.isEogToken(token) || model.detokenize([token]).includes('\n') || reason.length === REASON) break;
        reason.push(token);
      }
      // What was read is the question and at most the reason; the token that ended it was not
      before = [...tokens, ...reason].slice(0, sequence.nextTokenIndex);
      return yes([...tokens, ...reason, ...verdict], [' Yes', ' No']);
    },

    leaveOut: (story: Story) =>
      yes([...start, ...model.tokenize(conversation(LEAVE_OUT, `${news(story)}\n\nShould this story be left out? Answer Yes or No.`), true)], ['Yes', 'No']),
  };
}
