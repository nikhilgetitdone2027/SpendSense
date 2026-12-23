// Owner: Member 5 — the single place the app talks to the LLM (Groq).
// Every failure (timeout, rate limit, bad key, bad output) becomes
// { ok: false, userMessage } so routes can show a clear message and never crash.
const sdk = require('groq-sdk');

const Groq = sdk.default || sdk;
const MODEL = process.env.LLM_MODEL || 'llama-3.3-70b-versatile';
const TIMEOUT_MS = Number(process.env.LLM_TIMEOUT_MS) || 30000;

let client = null;
function getClient() {
  if (!client) client = new Groq({ apiKey: process.env.GROQ_API_KEY, timeout: TIMEOUT_MS, maxRetries: 1 });
  return client;
}

/** Maps SDK errors to a message a Finance reviewer can understand. */
function friendlyError(err) {
  const name = err && err.constructor && err.constructor.name;
  const status = err && err.status;
  if (name === 'APIConnectionTimeoutError') return 'The AI took too long to respond (timeout). Please try again.';
  if (status === 429) return 'The AI service is busy (rate limit reached). Wait a few seconds and try again.';
  if (status === 401) return 'The Groq API key is invalid. Check GROQ_API_KEY in server/.env and restart the server.';
  if (status === 403) return 'The Groq API key does not have permission for this model.';
  if (status === 404) return `The AI model "${MODEL}" was not found. Set LLM_MODEL in server/.env to a model your Groq account offers.`;
  if (status === 400) return 'The AI service rejected the request. Please rephrase and try again.';
  if (status >= 500) return 'The AI service is having problems right now. Please try again in a moment.';
  if (name === 'APIConnectionError') return 'Could not reach the AI service. Check your internet connection.';
  return 'Something went wrong while contacting the AI. Please try again.';
}

/**
 * Sends one prompt to the LLM.
 * @param {object} opts
 * @param {string} opts.system   system instructions
 * @param {string} opts.prompt   user message
 * @param {number} [opts.maxTokens]
 * @param {boolean} [opts.json]  ask Groq for a JSON object (JSON mode)
 * @returns {Promise<{ok: true, text: string} | {ok: false, userMessage: string}>}
 */
async function callLLM({ system, prompt, maxTokens = 1024, json = false }) {
  if (!process.env.GROQ_API_KEY) {
    return { ok: false, userMessage: 'The Groq API key is missing. Set GROQ_API_KEY in server/.env and restart the server.' };
  }
  try {
    const completion = await getClient().chat.completions.create({
      model: MODEL,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: prompt },
      ],
      temperature: 0.2, // factual tasks: keep answers consistent
      max_tokens: maxTokens,
      ...(json ? { response_format: { type: 'json_object' } } : {}),
    });

    const choice = completion.choices && completion.choices[0];
    if (!choice) return { ok: false, userMessage: 'The AI returned no answer. Please try again.' };
    if (choice.finish_reason === 'length') {
      return { ok: false, userMessage: 'The AI response was cut off. Please try a shorter question.' };
    }
    const text = (choice.message && choice.message.content ? choice.message.content : '').trim();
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
