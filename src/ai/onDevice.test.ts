afterEach(() => {
  delete (globalThis as Record<string, unknown>).LanguageModel;
});

describe('on-device sessions', () => {
  it('creates the model once, and uses a fresh clone for each prompt', async () => {
    const destroyed: string[] = [];
    const create = vi.fn<() => Promise<unknown>>(async () => ({
      prompt: async () => 'base',
      destroy: () => destroyed.push('base'),
      clone: async () => ({
        prompt: async (input: string) => `{"explanation":"${input.length > 0 ? 'ok' : ''}"}`,
        destroy: () => destroyed.push('clone'),
        clone: async () => {
          throw new Error('unused');
        },
      }),
    }));
    (globalThis as Record<string, unknown>).LanguageModel = { availability: async () => 'available', create };
    const { promptOnDevice } = await import('./onDevice');
    await Promise.all([promptOnDevice('a'), promptOnDevice('b')]);
    expect(create).toHaveBeenCalledTimes(1);
    expect(destroyed).toEqual(['clone', 'clone']);
  });
});

describe('on-device status and cancelling', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('tells listeners when a download starts and when the model is ready', async () => {
    let finish!: (session: unknown) => void;
    const create = vi.fn<() => Promise<unknown>>(() => new Promise((resolve) => (finish = resolve)));
    (globalThis as Record<string, unknown>).LanguageModel = { availability: async () => 'downloadable', create };
    const { onStatusChange, promptOnDevice } = await import('./onDevice');
    const listener = vi.fn<() => void>();
    onStatusChange(listener);

    const answer = promptOnDevice('a');
    expect(listener).toHaveBeenCalledTimes(1); // Download started.

    finish({ clone: async () => ({ prompt: async () => 'ok', destroy: () => undefined }) });
    await answer;
    expect(listener).toHaveBeenCalledTimes(2); // Ready.
  });

  it('stops waiting for a download when cancelled', async () => {
    const create = vi.fn<() => Promise<unknown>>(() => new Promise(() => undefined)); // A download that never finishes.
    (globalThis as Record<string, unknown>).LanguageModel = { availability: async () => 'downloadable', create };
    const { promptOnDevice } = await import('./onDevice');
    const controller = new AbortController();

    const answer = promptOnDevice('a', { signal: controller.signal });
    controller.abort(new DOMException('Cancelled', 'AbortError'));

    await expect(answer).rejects.toThrow('Cancelled');
  });
});
