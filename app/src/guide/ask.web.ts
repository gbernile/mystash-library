import type { ProviderId, Question } from './providers';

/** A browser has no safe place for a key, so the web version never takes one. */
export const canConnect = false;
export const saveKey = async (_id: ProviderId, _key: string) => {};
export const forgetKey = async (_id: ProviderId) => {};
export const readKey = async (_id: ProviderId): Promise<string | null> => null;

const SAMPLE = {
  idea: 'This is a sample answer, to show where the guide speaks. In the phone app, your own AI reads this idea, its original passage and its background, and answers the question you asked in a few plain sentences.',
  story:
    'This is a sample answer, to show where the guide speaks. In the phone app, your own AI compares the story with the author’s idea, and says where the comparison stops working.\n\nWhat would the author notice first?\nWhat would you do in their place?',
};

export async function ask(_id: ProviderId, _key: string, _model: string, question: Question): Promise<string> {
  await new Promise((done) => setTimeout(done, 700));
  return question.turns.at(-1)?.text.startsWith('<news>') ? SAMPLE.story : SAMPLE.idea;
}
