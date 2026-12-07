import { loadSettings } from './storage';

afterEach(() => {
  delete (globalThis as unknown as { chrome?: unknown }).chrome;
});

describe('loadSettings', () => {
  it('limits storage to the extension itself before reading the API key (R3)', async () => {
    const calls: string[] = [];
    (globalThis as unknown as { chrome: unknown }).chrome = {
      storage: {
        local: {
          setAccessLevel: async ({ accessLevel }: { accessLevel: string }) => {
            calls.push(`setAccessLevel:${accessLevel}`);
          },
          get: async () => {
            calls.push('get');
            return { settings: { aiMode: 'claude', claudeApiKey: 'sk-ant-key' } };
          },
        },
      },
    };

    const settings = await loadSettings();

    expect(calls).toEqual(['setAccessLevel:TRUSTED_CONTEXTS', 'get']);
    expect(settings.claudeApiKey).toBe('sk-ant-key');
  });

  it('still loads settings if Chrome refuses to change the access level', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    (globalThis as unknown as { chrome: unknown }).chrome = {
      storage: {
        local: {
          setAccessLevel: async () => {
            throw new Error('Not supported');
          },
          get: async () => ({ settings: { stack: 'govuk' } }),
        },
      },
    };
    expect((await loadSettings()).stack).toBe('govuk');
  });
});
