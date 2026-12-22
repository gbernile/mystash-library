export type ProviderId = 'gemini' | 'openai' | 'anthropic';
export type Turn = { role: 'user' | 'assistant'; text: string };
export type Question = { system: string; turns: Turn[] };

type Provider = {
  id: ProviderId;
  /** The company, as readers know it. */
  name: string;
  model: string;
  cost: string;
  keyPage: string;
  steps: string[];
  request: (key: string, model: string, question: Question) => { url: string; headers: Record<string, string>; body: unknown };
  /** The answer's text, or nothing if the AI declined or was cut off before it began. */
  read: (reply: any) => string;
};

/**
 * Three AI services a reader can bring their own key for. Requests go from the phone straight to
 * the service. `catalog.json` can name newer models with `models`, for when one is retired.
 */
export const PROVIDERS: Record<ProviderId, Provider> = {
  gemini: {
    id: 'gemini',
    name: 'Google Gemini',
    model: 'gemini-3.8-flash',
    cost: 'Has a free plan, with no card needed. On the free plan, Google may use what you ask to improve its products, unless you live in Europe or the UK. You must be 18 or older.',
    keyPage: 'https://aistudio.google.com/apikey',
    steps: ['Open Google AI Studio and sign in with your Google account.', 'Tap “Create API key” and copy it.', 'Come back here and paste it below.'],
    request: (key, model, { system, turns }) => ({
      url: `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      headers: { 'x-goog-api-key': key },
      body: {
        systemInstruction: { parts: [{ text: system }] },
        contents: turns.map((t) => ({ role: t.role === 'user' ? 'user' : 'model', parts: [{ text: t.text }] })),
        generationConfig: { thinkingConfig: { thinkingLevel: 'LOW' } },
      },
    }),
    read: (reply) =>
      (reply?.candidates?.[0]?.content?.parts ?? [])
        .filter((p: { thought?: boolean }) => !p.thought)
        .map((p: { text?: string }) => p.text ?? '')
        .join(''),
  },
  openai: {
    id: 'openai',
    name: 'OpenAI',
    model: 'gpt-6-luna',
    cost: 'Paid by use, from your OpenAI account. A question costs a small fraction of a cent. A ChatGPT subscription doesn’t include it.',
    keyPage: 'https://platform.openai.com/api-keys',
    steps: ['Open the OpenAI platform, sign in and add a little credit.', 'Tap “Create new secret key” and copy it.', 'Come back here and paste it below.'],
    request: (key, model, { system, turns }) => ({
      url: 'https://api.openai.com/v1/responses',
      headers: { authorization: `Bearer ${key}` },
      body: { model, instructions: system, input: turns.map((t) => ({ role: t.role, content: t.text })), store: false },
    }),
    read: (reply) =>
      (reply?.output ?? [])
        .filter((item: { type: string }) => item.type === 'message')
        .flatMap((item: { content?: { type: string; text?: string }[] }) => item.content ?? [])
        .map((part: { type: string; text?: string }) => (part.type === 'output_text' ? (part.text ?? '') : ''))
        .join(''),
  },
  anthropic: {
    id: 'anthropic',
    name: 'Anthropic Claude',
    model: 'claude-haiku-5-5',
    cost: 'Paid by use, from your Claude Console account. A question costs a small fraction of a cent. A Claude subscription is separate.',
    keyPage: 'https://platform.claude.com/settings/keys',
    steps: ['Open the Claude Console, sign in and add a little credit.', 'Tap “Create key” and copy it.', 'Come back here and paste it below.'],
    request: (key, model, { system, turns }) => ({
      url: 'https://api.anthropic.com/v1/messages',
      headers: { 'x-api-key': key, 'anthropic-version': '2026-10-21' },
      body: {
        model,
        max_tokens: 8000,
        output_config: { effort: 'low' },
        system,
        messages: turns.map((t) => ({ role: t.role, content: t.text })),
      },
    }),
    read: (reply) =>
      reply?.stop_reason === 'refusal'
        ? ''
        : (reply?.content ?? []).map((block: { type: string; text?: string }) => (block.type === 'text' ? (block.text ?? '') : '')).join(''),
  },
};

export const PROVIDER_IDS = Object.keys(PROVIDERS) as ProviderId[];

/** The model to use: the app's own, unless the catalogue names a well-formed newer one. */
export function modelFor(id: ProviderId, models?: Record<string, unknown>) {
  const newer = models?.[id];
  return typeof newer === 'string' && /^[a-z0-9][a-z0-9.-]{2,60}$/.test(newer) ? newer : PROVIDERS[id].model;
}

/** Why a request failed, in words that say what to do about it. */
export function explain(status: number, body: string) {
  if (status === 401 || status === 403 || /api[_ ]key[_ ](not valid|invalid)/i.test(body)) return 'This key wasn’t accepted. Check that you copied all of it, and that it’s still active.';
  if (status === 402 || /insufficient_quota|credit balance|billing/i.test(body)) return 'Your AI account has no credit left. Add some on the service’s website, then try again.';
  if (status === 429) return 'You’ve reached your AI account’s limit for now. Wait a little and try again.';
  if (status === 404) return 'This AI model is no longer offered. An update to the museum will fix it.';
  if (status >= 500) return 'The AI service is having trouble right now. Try again in a few minutes.';
  return 'The AI service couldn’t answer that. Try asking it another way.';
}
