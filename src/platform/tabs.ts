import { UnscannablePageError } from '@/core/scan/access';

/** The parts of a Chrome tab we use. `url` and `title` are hidden until we have access. */
export interface BrowserTab {
  id: number;
  url?: string;
  title?: string;
}

export async function getActiveTab(): Promise<BrowserTab> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id === undefined) throw new UnscannablePageError('No active tab found.');
  return { id: tab.id, url: tab.url, title: tab.title };
}

/**
 * Calls `listener` when, in the panel's own window, the user switches tab or the
 * active tab starts loading a new page. Both lose `activeTab` access. Events from
 * other windows are ignored: each window has its own side panel and its own
 * active tab. Returns a function that unsubscribes.
 */
export function onActiveTabChange(listener: () => void): () => void {
  // Until Chrome tells us which window the panel is in, treat every event as ours:
  // clearing results by mistake is safe, keeping results for the wrong page is not.
  let panelWindowId: number | undefined;
  void (async () => {
    try {
      panelWindowId = (await chrome.windows.getCurrent()).id;
    } catch {
      // Keep treating every event as ours.
    }
  })();
  const isPanelWindow = (windowId: number) => panelWindowId === undefined || windowId === panelWindowId;

  const onActivated = (info: { tabId: number; windowId: number }) => {
    if (isPanelWindow(info.windowId)) listener();
  };
  // @types/chrome has no TabChangeInfo type, so describe the one field we read.
  const onUpdated = (_id: number, info: { status?: string }, tab: chrome.tabs.Tab) => {
    if (tab.active && info.status === 'loading' && isPanelWindow(tab.windowId)) listener();
  };
  chrome.tabs.onActivated.addListener(onActivated);
  chrome.tabs.onUpdated.addListener(onUpdated);
  return () => {
    chrome.tabs.onActivated.removeListener(onActivated);
    chrome.tabs.onUpdated.removeListener(onUpdated);
  };
}
