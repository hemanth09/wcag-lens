/**
 * Optional "bring your own key" mode using the Claude API.
 * The key is sent only to api.anthropic.com, directly from the user's browser.
 * There is no server in between, and the developer of this extension never sees it.
 */
import { DEFAULT_CLAUDE_MODEL } from '@/core/settings/settings';
import { SYSTEM_PROMPT } from './prompt';

// The host permission for this endpoint is requested in src/platform/permissions.ts.
const ENDPOINT = 'https://api.anthropic.com/v1/messages';
export const REQUEST_TIMEOUT_MS = 60_000;

export class ClaudeError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    /** From a 429's retry-after header: how long Claude asked us to wait. */
    public readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = 'ClaudeError';
  }
}

/** retry-after is a number of seconds. Anything else is ignored. */
function parseRetryAfter(value: string | null): number | undefined {
  if (value === null || value.trim() === '') return undefined;
  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : undefined;
}

/**
 * Logs the API's own error type and message for debugging. Never logs the key or
 * the request, and the raw message is never shown in the panel.
 */
async function logErrorBody(response: Response): Promise<void> {
  try {
    const body = (await response.json()) as { error?: { type?: unknown; message?: unknown } };
    const type = typeof body.error?.type === 'string' ? body.error.type : 'unknown';
    const message = typeof body.error?.message === 'string' ? body.error.message : '';
    console.warn(`Claude API error ${response.status}: ${type}`, message);
  } catch {
    console.warn(`Claude API error ${response.status} (no readable error body)`);
  }
}

function errorFor(response: Response, model: string): ClaudeError {
  const { status } = response;
  if (status === 429) {
    const retryAfter = parseRetryAfter(response.headers.get('retry-after'));
    // No retry-after usually means a spending cap, which waiting will not fix.
    return retryAfter === undefined
      ? new ClaudeError(
          'Your Claude rate limit or spending limit was reached. Check your usage in the Claude Console.',
          status,
        )
      : // The wait is shown, counting down, next to "Try AI again", so no fixed number here.
        new ClaudeError("Claude's rate limit was reached. You can try again in a moment.", status, retryAfter);
  }
  const messages: Record<number, string> = {
    // Often a model that does not support structured outputs or effort, which explain
    // requests use. Only suggest the default model to someone not already on it.
    400:
      model === DEFAULT_CLAUDE_MODEL
        ? 'Claude could not process the request. Try again, or check for an update to WCAG Lens.'
        : `Claude could not process the request. The model in Settings may not support it. Try the default model, ${DEFAULT_CLAUDE_MODEL}.`,
    401: 'Your Claude API key was rejected. Check it in Settings.',
    403: 'Your Claude API key does not have permission for this model.',
    404: `The model "${model}" was not found. Check the model name in Settings.`,
    413: 'The request was too large for Claude.',
    500: 'Claude had a problem. Try again shortly.',
    529: 'Claude is busy right now. Try again shortly.',
  };
  return new ClaudeError(messages[status] ?? `Claude API error (${status}).`, status);
}

export async function promptClaude(
  userPrompt: string,
  apiKey: string,
  model: string,
  options: {
    signal?: AbortSignal;
    maxTokens?: number;
    system?: string;
    requireComplete?: boolean;
    /**
     * A JSON schema the reply must match (structured outputs). Sent only for real
     * explain requests; the key test leaves it off to stay as small as possible.
     */
    schema?: object;
    /** How much the model thinks before answering. Thinking counts towards maxTokens. */
    effort?: 'low' | 'medium' | 'high';
  } = {},
): Promise<string> {
  const { signal, maxTokens = 1500, system = SYSTEM_PROMPT, requireComplete = true, schema, effort } = options;
  if (!apiKey) throw new ClaudeError('Add your Claude API key in Settings to use this mode.');
  const resolvedModel = model.trim() || DEFAULT_CLAUDE_MODEL;

  // Never hang forever on a slow network: give up after REQUEST_TIMEOUT_MS,
  // and still honour the caller's own cancel signal.
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;

  let response: Response;
  try {
    response = await fetch(ENDPOINT, {
      method: 'POST',
      signal: combined,
      // The key must never be sent with cookies or to a redirect target.
      credentials: 'omit',
      redirect: 'error',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        // Required for calls made directly from a browser. Safe here because the
        // key belongs to the user and never leaves their own machine except to Anthropic.
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: resolvedModel,
        max_tokens: maxTokens,
        ...(system ? { system } : {}),
        // No assistant prefill: it cannot be combined with structured outputs.
        ...(schema || effort
          ? {
              output_config: {
                ...(schema ? { format: { type: 'json_schema', schema } } : {}),
                ...(effort ? { effort } : {}),
              },
            }
          : {}),
        messages: [{ role: 'user', content: userPrompt }],
      }),
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    if (timeout.aborted) throw new ClaudeError('Claude took too long to reply. Try again.');
    throw new ClaudeError('Could not reach Claude. Check your internet connection and try again.');
  }

  if (!response.ok) {
    // Never retried automatically (R9): the user decides whether to ask again.
    await logErrorBody(response);
    throw errorFor(response, resolvedModel);
  }

  let data: { content?: { type: string; text?: string }[]; stop_reason?: string };
  try {
    data = (await response.json()) as typeof data;
  } catch {
    throw new ClaudeError('Claude returned a response that could not be read.');
  }
  // A declined request may not match the schema, so never treat it as a fix.
  if (data.stop_reason === 'refusal') throw new ClaudeError('Claude declined to answer this request.');
  const text = data.content?.find((c) => c.type === 'text')?.text;
  if (!text) throw new ClaudeError('Claude returned an empty response.');
  // A reply cut off at max_tokens is broken JSON, so treat it as a failure (the
  // caller then shows the built-in guidance) rather than showing a fragment.
  if (requireComplete && data.stop_reason === 'max_tokens') {
    throw new ClaudeError('The answer from Claude was too long and was cut off.');
  }
  return text;
}

/**
 * Checks the key and model work, for the "Test and save key" button. Kept as
 * small as possible (no system prompt, a few output tokens), because the
 * request is billed to the user.
 */
export async function testClaudeKey(apiKey: string, model: string): Promise<void> {
  await promptClaude('Reply with OK.', apiKey, model, { maxTokens: 8, system: '', requireComplete: false });
}
