/** In-memory fake used by vi.mock('@/platform/tabs') in component tests. */
import type { BrowserTab } from '../tabs';

export const TEST_TAB: BrowserTab = { id: 7, url: 'https://example.com/', title: 'Example' };

const listeners = new Set<() => void>();

export const getActiveTab = vi.fn(async (): Promise<BrowserTab> => TEST_TAB);

export const onActiveTabChange = vi.fn((listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
});

/** Simulates the user switching tab or the page navigating. */
export function emitActiveTabChange(): void {
  for (const listener of listeners) listener();
}
