/** Fake used by vi.mock('@/platform/scanner'). Set scanTab's result in each test. */
import type { ScanResult } from '@/core/types';
import type { HighlightOutcome } from '../pageScripts';
import type { BrowserTab } from '../tabs';

export const scanTab = vi.fn(async (_tab: BrowserTab): Promise<ScanResult> => {
  throw new Error('scanTab was not given a result in this test.');
});

export const highlightElement = vi.fn(
  async (_tabId: number, _target: readonly string[]): Promise<HighlightOutcome> => ({
    status: 'shown',
    details: { label: 'input#email', width: 200, height: 40, role: 'textbox', name: '' },
  }),
);
