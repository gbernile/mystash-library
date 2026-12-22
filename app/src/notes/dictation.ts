export type Dictation = { listening: boolean; problem: string | null; start: (before: string) => void; stop: () => void };

/** On a phone, the keyboard's own microphone does this. */
export const canDictate = false;

export const useDictation = (_onText: (text: string) => void): Dictation => ({ listening: false, problem: null, start: () => {}, stop: () => {} });
