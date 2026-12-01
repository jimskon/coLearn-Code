'use strict';

// Calls Claude for a suggested coding of one unit. Nothing is saved here: the
// coder accepts or edits the suggestion and saves it like any other coding.
const Anthropic = require('@anthropic-ai/sdk');
const config = require('../config');
const { HttpError } = require('../utils/httpError');

let client = null;

const aiEnabled = () => !!config.ai.apiKey;

function getClient() {
  if (!aiEnabled()) throw new HttpError(503, 'AI suggestions are off. Add ANTHROPIC_API_KEY to server/.env and restart the server.');
  client ??= new Anthropic.Anthropic({ apiKey: config.ai.apiKey });
  return client;
}

/**
 * @param {{ system: string, user: string, schema: object }} request  from buildSuggestionRequest
 * @returns {Promise<{ parsed: object, model: string }>}
 */
async function requestSuggestion({ system, user, schema }) {
  const params = {
    model: config.ai.model,
    max_tokens: 16000,
    output_config: { effort: config.ai.effort, format: { type: 'json_schema', schema } },
    system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: user }],
  };
  // If a safety check declines the request, the API retries it on a fallback model.
  const withFallback = { ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' };
  let response;
  try {
    try {
      response = await getClient().beta.messages.create(withFallback);
    } catch (err) {
      // An account or model without the fallback option: ask once more without it.
      if (!(err instanceof Anthropic.BadRequestError) || !/fallback/i.test(err.message)) throw err;
      response = await getClient().messages.create(params);
    }
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) throw new HttpError(503, 'The Anthropic API key in server/.env was not accepted.');
    if (err instanceof Anthropic.RateLimitError) throw new HttpError(429, 'The AI is busy. Try again in a minute.');
    if (err instanceof Anthropic.BadRequestError) throw new HttpError(502, `The AI request was rejected: ${err.message}`);
    if (err instanceof Anthropic.APIError) throw new HttpError(502, `The AI service returned an error (${err.status ?? 'no status'}). Try again.`);
    throw err;
  }
  if (response.stop_reason === 'refusal') throw new HttpError(502, 'The AI declined to code this question. Code it by hand.');
  if (response.stop_reason === 'max_tokens') throw new HttpError(502, 'The AI answer was cut off. Try again.');
  const text = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  try {
    return { parsed: JSON.parse(text), model: response.model };
  } catch {
    throw new HttpError(502, 'The AI answer could not be read. Try again.');
  }
}

module.exports = { aiEnabled, requestSuggestion };
