// Owner: Member 5 — the single place the app talks to the LLM.
// Every failure (timeout, rate limit, bad key, refusal, bad output) becomes
// { ok: false, userMessage } so routes can show a clear message and never crash.
const sdk = require('@anthropic-ai/sdk');

const Anthropic = sdk.default || sdk;
const MODEL = process.env.LLM_MODEL || 'claude-opus-5-5';
const TIMEOUT_MS = Number(process.env.LLM_TIMEOUT_MS) || 30000;

let client = null;
function getClient() {
  if (!client) client = new Anthropic({ timeout: TIMEOUT_MS, maxRetries: 1 });
  return client;
}

/** Maps SDK errors to a message a Finance reviewer can understand. */
function friendlyError(err) {
  if (err instanceof Anthropic.APIConnectionTimeoutError) return 'The AI took too long to respond (timeout). Please try again.';
  if (err instanceof Anthropic.RateLimitError) return 'The AI service is busy (rate limit reached). Wait a few seconds and try again.';
  if (err instanceof Anthropic.AuthenticationError) return 'The AI API key is missing or invalid. Set ANTHROPIC_API_KEY in server/.env and restart the server.';
  if (err instanceof Anthropic.PermissionDeniedError) return 'The AI API key does not have permission for this model.';
  if (err instanceof Anthropic.BadRequestError) return 'The AI service rejected the request. Please rephrase and try again.';
  if (err instanceof Anthropic.APIConnectionError) return 'Could not reach the AI service. Check your internet connection.';
  if (err instanceof Anthropic.APIError) return `The AI service returned an error (${err.status ?? 'unknown'}). Please try again.`;
  if (/api key|apiKey|auth/i.test(String(err && err.message))) {
    return 'The AI API key is missing. Set ANTHROPIC_API_KEY in server/.env and restart the server.';
  }
  return 'Something went wrong while contacting the AI. Please try again.';
}

/**
 * Sends one prompt to the LLM.
 * @returns {Promise<{ok: true, text: string} | {ok: false, userMessage: string}>}
 */
async function callLLM({ system, prompt, maxTokens = 4000 }) {
  try {
    const response = await getClient().beta.messages.create({
      model: MODEL,
      max_tokens: maxTokens,
      system,
      messages: [{ role: 'user', content: prompt }],
      output_config: { effort: 'low' }, // short, factual tasks: keep it fast
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default', // if the model declines, the API retries on a fallback model
    });

    if (response.stop_reason === 'refusal') {
      return { ok: false, userMessage: 'The AI declined to answer this request. Try rephrasing it.' };
    }
    if (response.stop_reason === 'max_tokens') {
      return { ok: false, userMessage: 'The AI response was cut off. Please try a shorter question.' };
    }
    const text = response.content
      .filter((b) => b.type === 'text')
      .map((b) => b.text)
      .join('')
      .trim();
    if (!text) return { ok: false, userMessage: 'The AI returned an empty answer. Please try again.' };
    return { ok: true, text };
  } catch (err) {
    console.error('[llm] call failed:', err && err.message);
    return { ok: false, userMessage: friendlyError(err) };
  }
}

/** Extracts the first JSON object/array from model text. Returns null if it is not valid JSON. */
function parseJson(text) {
  const cleaned = text.replace(/```(?:json)?/gi, '').trim();
  const start = cleaned.search(/[[{]/);
  if (start === -1) return null;
  const end = Math.max(cleaned.lastIndexOf('}'), cleaned.lastIndexOf(']'));
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

module.exports = { callLLM, parseJson, MODEL };
