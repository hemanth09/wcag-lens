import { onActiveTabChange } from './tabs';

type Handler = (...args: never[]) => void;

/** A minimal stand-in for the parts of chrome.tabs and chrome.windows that tabs.ts uses. */
function fakeChrome(panelWindowId: number) {
  const handlers = { activated: new Set<Handler>(), updated: new Set<Handler>() };
  const event = (set: Set<Handler>) => ({
    addListener: (h: Handler) => set.add(h),
    removeListener: (h: Handler) => set.delete(h),
  });
  (globalThis as unknown as { chrome: unknown }).chrome = {
    windows: { getCurrent: async () => ({ id: panelWindowId }) },
    tabs: { onActivated: event(handlers.activated), onUpdated: event(handlers.updated) },
  };
  return {
    activate: (windowId: number) => {
      for (const h of handlers.activated) (h as (i: unknown) => void)({ tabId: 1, windowId });
    },
    load: (windowId: number, active = true) => {
      for (const h of handlers.updated) {
        (h as (id: number, i: unknown, t: unknown) => void)(1, { status: 'loading' }, { active, windowId });
      }
    },
    listenerCount: () => handlers.activated.size + handlers.updated.size,
  };
}

afterEach(() => {
  delete (globalThis as unknown as { chrome?: unknown }).chrome;
});

describe('onActiveTabChange', () => {
  it('reacts to tab switches and navigation in the panel window only', async () => {
    const chromeFake = fakeChrome(1);
    const listener = vi.fn<() => void>();
    onActiveTabChange(listener);
    await Promise.resolve(); // Let windows.getCurrent() resolve.

    chromeFake.activate(2);
    chromeFake.load(2);
    chromeFake.load(1, false);
    expect(listener).not.toHaveBeenCalled();

    chromeFake.activate(1);
    chromeFake.load(1);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('unsubscribes', () => {
    const chromeFake = fakeChrome(1);
    const unsubscribe = onActiveTabChange(vi.fn<() => void>());
    unsubscribe();
    expect(chromeFake.listenerCount()).toBe(0);
  });
});
