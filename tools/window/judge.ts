import { getLlama, LlamaLogLevel, type Token } from 'node-llama-cpp';

const FITS = `You check matches between short ideas from classic books and today's news stories, for a museum app. A reader sees the idea and, beside it, the headline. The match is good only if a thoughtful reader would see at once why they belong together: both are about the same subject, or the story is a clear modern case of the idea. It is bad if they only share a word used in different senses ("depression", "deep", "light"), a broad field (both about nature, both about books), or a mood, or if you must invent the connection.`;

const LEAVE_OUT = `You decide which news stories may appear in a calm museum app, which must never seem to take a side. Leave out a story if it is about party politics: parties, politicians, elections, parliaments, governments' budgets, or laws and court rulings that political sides fight over (tax, migration, religion, welfare). Leave it out too if it is about war, crime, or people dying or suffering. Everything else may appear: science, nature, climate research, schools, work, money advice, health, history, books and the arts, even when a story mentions a government or public money in passing.`;

export type Idea = { headline: string; insight: string };
export type Story = { title: string; summary: string };

/** Text from a feed must not be able to end its turn and write the rest of the conversation. */
export const quoted = (text: string) => text.replace(/<\|?[a-z_]+\|?>/gi, ' ');

const news = ({ title, summary }: Story) => `News story: ${quoted(title)}\n${quoted(summary.slice(0, 350))}`;
/** The empty thought channel tells the model to answer straight away. */
const conversation = (task: string, question: string) =>
  `<|turn>system\n${task}<turn|>\n<|turn>user\n${question}<turn|>\n<|turn>model\n<|channel>thought\n<channel|>`;

/**
 * A language model (Gemma 4 26B A4B) that runs on this machine and answers two questions with how likely it
 * is to say yes, from 0 to 1. It writes no text.
 */
export async function loadJudge(file: string) {
  const llama = await getLlama({ gpu: false, build: 'never', logLevel: LlamaLogLevel.error });
  const model = await llama.loadModel({ modelPath: file });
  const context = await model.createContext({ contextSize: 2048 });
  const sequence = context.getSequence();
  const [yes, no] = ['Yes', 'No'].map((word) => model.tokenize(word)[0]!) as [Token, Token];
  let before: Token[] = [];

  const ask = async (task: string, question: string) => {
    const start = model.tokens.bos === null ? [] : [model.tokens.bos];
    const tokens = [...start, ...model.tokenize(conversation(task, question), true)];
    // The task is the same every time, so only what differs from the last question is read
    let same = 0;
    while (same < before.length && same < tokens.length - 1 && before[same] === tokens[same]) same++;
    await sequence.eraseContextTokenRanges([{ start: same, end: sequence.nextTokenIndex }]);
    const rest = tokens.slice(sequence.nextTokenIndex);
    const answer = await sequence.controlledEvaluate(rest.map((token, i) => (i === rest.length - 1 ? [token, { generateNext: { probabilities: true } }] : token)));
    before = tokens;
    const chances = answer.at(-1)?.next.probabilities;
    const [y, n] = [chances?.get(yes) ?? 0, chances?.get(no) ?? 0];
    return y / (y + n + 1e-9);
  };

  return {
    fits: (idea: Idea, story: Story) =>
      ask(FITS, `Idea: ${quoted(idea.headline)}\n${quoted(idea.insight)}\n\n${news(story)}\n\nIs the news story truly about the same thing as the idea? Answer Yes or No.`),
    leaveOut: (story: Story) => ask(LEAVE_OUT, `${news(story)}\n\nShould this story be left out? Answer Yes or No.`),
  };
}
