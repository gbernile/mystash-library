import * as SecureStore from 'expo-secure-store';

import { explain, PROVIDERS, type ProviderId, type Question } from './providers';

const KEY = (id: ProviderId) => `mystash.key.${id}`;
const TIMEOUT = 60_000;

/** False where a key can't be kept safely, as in a browser. The guide then only shows a sample. */
export const canConnect = true;

/** Keys live in the phone's own encrypted storage, never with the app's other settings. */
export const saveKey = (id: ProviderId, key: string) => SecureStore.setItemAsync(KEY(id), key, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
export const forgetKey = (id: ProviderId) => SecureStore.deleteItemAsync(KEY(id));
export const readKey = (id: ProviderId) => SecureStore.getItemAsync(KEY(id));

/** Sends a question straight from the phone to the reader's AI service. Errors carry a message for the reader. */
export async function ask(id: ProviderId, key: string, model: string, question: Question): Promise<string> {
  const { url, headers, body } = PROVIDERS[id].request(key, model, question);
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT);
  let status: number;
  let text: string;
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: stop.signal,
    });
    status = response.status;
    text = await response.text();
  } catch {
    throw new Error('The guide can’t be reached. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
  }
  if (status !== 200) throw new Error(explain(status, text));
  let answer = '';
  try {
    answer = PROVIDERS[id].read(JSON.parse(text)).trim();
  } catch {
    // Not the shape we know: treated as no answer
  }
  if (!answer) throw new Error('The guide had no answer to that. Try asking it another way.');
  return answer;
}
