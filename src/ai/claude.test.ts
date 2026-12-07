import { ClaudeError, promptClaude, testClaudeKey } from './claude';
import { RESPONSE_SCHEMA } from './prompt';

const KEY = 'sk-ant-api03-secret-test-key-0000';

function sentBody(fetchMock: ReturnType<typeof vi.spyOn>): Record<string, unknown> {
  const init = fetchMock.mock.calls[0][1] as RequestInit | undefined;
  return JSON.parse(String(init?.body)) as Record<string, unknown>;
}

function errorReply(status: number, headers: Record<string, string> = {}) {
  return vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify({ type: 'error', error: { type: 'rate_limit_error', message: 'Number of requests has exceeded your rate limit.' } }), {
      status,
      headers,
    }),
  );
}

function replyWith(text: string) {
  return vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response(JSON.stringify({ content: [{ type: 'text', text }] })));
}

describe('promptClaude', () => {
  it('turns API errors into plain-English messages', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 401 }));
    await expect(promptClaude('hi', 'bad', '')).rejects.toThrow('Your Claude API key was rejected');
  });

  it('names the model it tried when the model is not found', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 404 }));
    await expect(promptClaude('hi', 'k', '  ')).rejects.toThrow('"claude-sonnet-5-5" was not found');
  });

  it('explains network failures in plain language', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(promptClaude('hi', 'k', '')).rejects.toThrow('Could not reach Claude');
  });

  it('never follows redirects or sends cookies with the key', async () => {
    const fetchMock = replyWith('ok');
    await promptClaude('hi', 'k', '');
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ credentials: 'omit', redirect: 'error' });
  });

  it('treats a reply cut off at max_tokens as a failure, not a fix', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ content: [{ type: 'text', text: '{"explanation":"Add a' }], stop_reason: 'max_tokens' })),
    );
    await expect(promptClaude('hi', 'k', '')).rejects.toThrow('too long and was cut off');
  });

  it('asks for structured output matching the schema when given one', async () => {
    const fetchMock = replyWith('{"explanation":"ok","whoIsAffected":"","fixedCode":""}');
    await promptClaude('hi', KEY, '', { schema: RESPONSE_SCHEMA });
    const body = sentBody(fetchMock);
    expect(body.output_config).toEqual({ format: { type: 'json_schema', schema: RESPONSE_SCHEMA } });
    expect(body).not.toHaveProperty('output_format'); // Deprecated.
    const messages = body.messages as { role: string }[];
    expect(messages.map((m) => m.role)).toEqual(['user']); // No assistant prefill.
    const headers = (fetchMock.mock.calls[0][1] as RequestInit).headers as Record<string, string>;
    expect(headers).not.toHaveProperty('anthropic-beta');
  });

  it('sends effort inside output_config, next to the schema', async () => {
    const fetchMock = replyWith('{"explanation":"ok","whoIsAffected":"","fixedCode":""}');
    await promptClaude('hi', KEY, '', { schema: RESPONSE_SCHEMA, effort: 'low' });
    expect(sentBody(fetchMock).output_config).toEqual({
      format: { type: 'json_schema', schema: RESPONSE_SCHEMA },
      effort: 'low',
    });
  });

  it('suggests the default model when Claude cannot process the request', async () => {
    errorReply(400);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await expect(promptClaude('hi', KEY, 'claude-old-model')).rejects.toThrow(
      'The model in Settings may not support it. Try the default model, claude-sonnet-5-5.',
    );
  });

  it('does not suggest the default model to someone already using it', async () => {
    errorReply(400);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const err = (await promptClaude('hi', KEY, 'claude-sonnet-5-5').catch((e: unknown) => e)) as Error;
    expect(err.message).toBe('Claude could not process the request. Try again, or check for an update to WCAG Lens.');
    // An empty model name means the default too.
    const blank = (await promptClaude('hi', KEY, '  ').catch((e: unknown) => e)) as Error;
    expect(blank.message).not.toMatch(/Try the default model/);
  });

  it('sends no output_config without a schema', async () => {
    const fetchMock = replyWith('ok');
    await promptClaude('hi', KEY, '');
    expect(sentBody(fetchMock)).not.toHaveProperty('output_config');
  });

  it('logs the API error type and message, but never the key or the request', async () => {
    errorReply(400);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await expect(promptClaude('private prompt text', KEY, '')).rejects.toThrow('Claude could not process the request');
    const logged = JSON.stringify(warn.mock.calls);
    expect(logged).toContain('rate_limit_error');
    expect(logged).toContain('Number of requests has exceeded your rate limit.');
    expect(logged).not.toContain(KEY);
    expect(logged).not.toContain('private prompt text');
  });

  it('never shows the raw API message to the user', async () => {
    errorReply(400);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const err = await promptClaude('hi', KEY, '').catch((e: unknown) => e);
    expect((err as Error).message).not.toContain('Number of requests');
  });

  it('reads how long to wait when a 429 has retry-after', async () => {
    errorReply(429, { 'retry-after': '12' });
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const err = (await promptClaude('hi', KEY, '').catch((e: unknown) => e)) as ClaudeError;
    expect(err).toBeInstanceOf(ClaudeError);
    // The countdown is shown live by the button, so the message has no fixed number.
    expect(err.message).toBe("Claude's rate limit was reached. You can try again in a moment.");
    expect(err.retryAfterSeconds).toBe(12);
  });

  it('points to the Claude Console when a 429 has no retry-after (e.g. a spending limit)', async () => {
    errorReply(429);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const err = (await promptClaude('hi', KEY, '').catch((e: unknown) => e)) as ClaudeError;
    expect(err.message).toBe(
      'Your Claude rate limit or spending limit was reached. Check your usage in the Claude Console.',
    );
    expect(err.retryAfterSeconds).toBeUndefined();
  });

  it('ignores a retry-after it cannot read', async () => {
    errorReply(429, { 'retry-after': 'soon' });
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const err = (await promptClaude('hi', KEY, '').catch((e: unknown) => e)) as ClaudeError;
    expect(err.retryAfterSeconds).toBeUndefined();
  });

  it('never retries by itself (R9)', async () => {
    const fetchMock = errorReply(429, { 'retry-after': '1' });
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await promptClaude('hi', KEY, '').catch(() => undefined);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('treats a declined request as a failure, not a fix', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ content: [{ type: 'text', text: 'I cannot' }], stop_reason: 'refusal' })),
    );
    await expect(promptClaude('hi', KEY, '')).rejects.toThrow('Claude declined');
  });

  it('rethrows a cancel from the caller unchanged', async () => {
    const controller = new AbortController();
    controller.abort();
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new DOMException('Aborted', 'AbortError'));
    await expect(promptClaude('hi', 'k', '', { signal: controller.signal })).rejects.toThrow('Aborted');
  });
});

describe('testClaudeKey', () => {
  it('uses a tiny request, because it is billed to the user', async () => {
    const fetchMock = replyWith('OK');
    await testClaudeKey('k', '');
    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body)) as Record<string, unknown>;
    expect(body.max_tokens).toBeLessThanOrEqual(16);
    expect(body).not.toHaveProperty('system');
    expect(body).not.toHaveProperty('output_config');
  });

  it('accepts a reply cut short by its tiny token limit', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ content: [{ type: 'text', text: 'OK, I' }], stop_reason: 'max_tokens' })),
    );
    await expect(testClaudeKey('k', '')).resolves.toBeUndefined();
  });
});
