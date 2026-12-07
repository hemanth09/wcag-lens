import { AXE_SCRIPT_FILE, AXE_TAGS, topLevelSelector } from '@/core/axe/config';
import { normalizeAxeResult, type RawAxeResult } from '@/core/axe/normalize';
import {
  BROWSER_PAGE_MESSAGE,
  isBrowserPage,
  SCAN_NO_RESULT_MESSAGE,
  toAccessError,
  toScanRunError,
  UnscannablePageError,
} from '@/core/scan/access';
import type { ScanResult } from '@/core/types';
import { type HighlightOutcome, highlightInPage, runAxeInPage } from './pageScripts';
import type { BrowserTab } from './tabs';

/** Injects axe-core into the tab and returns the normalised results. */
export async function scanTab(tab: BrowserTab): Promise<ScanResult> {
  if (isBrowserPage(tab.url)) throw new UnscannablePageError(BROWSER_PAGE_MESSAGE);

  // Put axe in every frame we may access, so it can test iframe content too.
  // If that fails, try the top frame alone: its error says what access is missing,
  // and frames axe cannot reach are reported as untested rather than lost.
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, files: [AXE_SCRIPT_FILE] });
  } catch {
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: [AXE_SCRIPT_FILE] });
    } catch (err) {
      throw toAccessError(err instanceof Error ? err.message : String(err), tab.url);
    }
  }

  let injection: chrome.scripting.InjectionResult<unknown> | undefined;
  try {
    [injection] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: runAxeInPage,
      args: [[...AXE_TAGS]],
    });
  } catch (err) {
    // E.g. "Frame with ID 0 was removed": the page navigated between the two steps.
    console.warn(err);
    throw toScanRunError(err instanceof Error ? err.message : String(err));
  }
  if (!injection?.result) throw new Error(SCAN_NO_RESULT_MESSAGE);
  return normalizeAxeResult(injection.result as RawAxeResult, tab.title ?? '');
}

export type { ElementDetails, HighlightOutcome, HighlightResult } from './pageScripts';

/** Scrolls to a failing element and marks it on the page. See highlightInPage for the results. */
export async function highlightElement(tabId: number, target: readonly string[]): Promise<HighlightOutcome> {
  const selector = topLevelSelector(target);
  if (!selector) return { status: 'not-found' };
  const [injection] = await chrome.scripting.executeScript({
    target: { tabId },
    func: highlightInPage,
    args: [selector],
  });
  return (injection?.result as HighlightOutcome | undefined) ?? { status: 'not-found' };
}
