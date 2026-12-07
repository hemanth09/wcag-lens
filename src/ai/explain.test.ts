import { DEFAULT_SETTINGS } from '@/core/settings/settings';
import { labelIssue as issue } from '@/test/fixtures';
import { chooseEngine, EXPLAIN_MAX_TOKENS, explainIssue } from './explain';

afterEach(() => {
  delete (globalThis as Record<string, unknown>).LanguageModel;
});

describe('chooseEngine', () => {
  it('uses built-in guidance when on-device AI is missing', async () => {
    expect(await chooseEngine(DEFAULT_SETTINGS)).toBe('library');
  });

  it('uses on-device AI when Chrome reports it is available', async () => {
    (globalThis as Record<string, unknown>).LanguageModel = { availability: async () => 'available' };
    expect(await chooseEngine(DEFAULT_SETTINGS)).toBe('on-device');
  });

  it('never calls Claude without a key', async () => {
    expect(await chooseEngine({ ...DEFAULT_SETTINGS, aiMode: 'claude' })).toBe('library');
  });

  it('says why there is no AI answer in Claude mode with no key', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const fix = await explainIssue(issue, issue.nodes[0], { ...DEFAULT_SETTINGS, aiMode: 'claude' });
    expect(fix.source).toBe('library');
    expect(fix.notice).toMatch(/no API key is saved/);
    expect(fix.canRetry).toBeUndefined();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('respects AI being turned off', async () => {
    (globalThis as Record<string, unknown>).LanguageModel = { availability: async () => 'available' };
    expect(await chooseEngine({ ...DEFAULT_SETTINGS, aiMode: 'off' })).toBe('library');
  });
});

describe('explainIssue with Claude', () => {
  it('sends only the redacted prompt to api.anthropic.com', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({ content: [{ type: 'text', text: '{"explanation":"Add a label.","whoIsAffected":"x","fixedCode":"y"}' }] }),
        { status: 200 },
      ),
    );
    const fix = await explainIssue(issue, issue.nodes[0], {
      ...DEFAULT_SETTINGS,
      aiMode: 'claude',
      claudeApiKey: 'sk-ant-test',
    });

    expect(fix.source).toBe('claude');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.anthropic.com/v1/messages');
    expect(String(init?.body)).not.toContain('jane@example.com');
    expect(init?.headers).toMatchObject({ 'x-api-key': 'sk-ant-test' });
    // Structured outputs: the reply must match the fix schema.
    const body = JSON.parse(String(init?.body)) as { output_config?: { format?: { type?: string } } };
    expect(body.output_config?.format?.type).toBe('json_schema');
    // Low effort and room for thinking, so a short fix is not cut off.
    const sent = JSON.parse(String(init?.body)) as { max_tokens: number; output_config: { effort?: string } };
    expect(sent.output_config.effort).toBe('low');
    expect(sent.max_tokens).toBe(EXPLAIN_MAX_TOKENS);
  });

  it('carries the retry-after from Claude through to the built-in guidance', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 429, headers: { 'retry-after': '30' } }));
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fix = await explainIssue(issue, issue.nodes[0], { ...DEFAULT_SETTINGS, aiMode: 'claude', claudeApiKey: 'sk-ant-test' });
    expect(fix.source).toBe('library');
    expect(fix.retryAfterSeconds).toBe(30);
    expect(fix.notice).toBe("Claude's rate limit was reached. You can try again in a moment. Showing the built-in guidance instead.");
  });

  it('treats an empty fixedCode as an explanation-only answer, not an error', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ content: [{ type: 'text', text: '{"explanation":"Check the heading order.","whoIsAffected":"Screen reader users","fixedCode":""}' }] })),
    );
    const fix = await explainIssue(issue, issue.nodes[0], { ...DEFAULT_SETTINGS, aiMode: 'claude', claudeApiKey: 'sk-ant-test' });
    expect(fix.source).toBe('claude');
    expect(fix.explanation).toBe('Check the heading order.');
    expect(fix.fixedCode).toBe('');
    expect(fix.notice).toBeUndefined();
  });

  it('falls back to built-in guidance, saying why, when Claude fails (R7)', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 401 }));
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fix = await explainIssue(issue, issue.nodes[0], { ...DEFAULT_SETTINGS, aiMode: 'claude', claudeApiKey: 'bad' });
    expect(fix.source).toBe('library');
    expect(fix.fixedCode).toContain('<label for="email">');
    expect(fix.notice).toMatch(/Your Claude API key was rejected. .*built-in guidance instead/);
    expect(fix.canRetry).toBe(true);
  });

  it('gives built-in guidance, and sends nothing, when access to Claude was refused', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const fix = await explainIssue(
      issue,
      issue.nodes[0],
      { ...DEFAULT_SETTINGS, aiMode: 'claude', claudeApiKey: 'sk-ant-test' },
      { claudeAllowed: false },
    );
    expect(fix.source).toBe('library');
    expect(fix.notice).toMatch(/needs permission/);
    expect(fix.canRetry).toBe(true);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('rethrows when the user cancels, instead of falling back', async () => {
    const controller = new AbortController();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      controller.abort();
      throw new DOMException('Aborted', 'AbortError');
    });
    await expect(
      explainIssue(issue, issue.nodes[0], { ...DEFAULT_SETTINGS, aiMode: 'claude', claudeApiKey: 'k' }, { signal: controller.signal }),
    ).rejects.toThrow('Aborted');
  });
});

describe('explainIssue with on-device AI', () => {
  it('falls back to built-in guidance when the model cannot be created (R7)', async () => {
    (globalThis as Record<string, unknown>).LanguageModel = {
      availability: async () => 'downloadable',
      create: async () => {
        throw new DOMException('Not enough space', 'QuotaExceededError');
      },
    };
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fix = await explainIssue(issue, issue.nodes[0], DEFAULT_SETTINGS);
    expect(fix.source).toBe('library');
    expect(fix.explanation).toMatch(/visible <label>/);
    expect(fix.notice).toMatch(/On-device AI could not answer/);
  });
});
