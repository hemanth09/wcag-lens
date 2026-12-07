/**
 * Rules for which pages WCAG Lens can scan, and the errors it shows when it can't.
 * Pure logic: the Chrome calls live in src/platform.
 */

/** Optional host permissions for "Allow on all sites". Must match manifest.json. */
export const ALL_SITES = ['https://*/*', 'http://*/*'];

export const BROWSER_PAGE_MESSAGE =
  'This is a browser page, such as the new tab page, Chrome settings or the Chrome Web Store. Chrome does not let extensions scan these. Open a website and try again.';

export const FILE_ACCESS_MESSAGE =
  'To scan local files, open chrome://extensions, choose Details on WCAG Lens and turn on "Allow access to file URLs".';

/** The site needs a one-off permission before it can be scanned. */
export class PermissionNeededError extends Error {
  constructor(public readonly origin: string) {
    super(`Permission needed to scan ${origin}`);
    this.name = 'PermissionNeededError';
  }
}

/** The page can never be scanned, e.g. a chrome:// page. The message is shown to the user. */
export class UnscannablePageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnscannablePageError';
  }
}

/**
 * Chrome hides a tab's URL, and blocks scripts, until the extension has access to it.
 * Access comes from clicking the toolbar icon on that tab (activeTab), or from an
 * optional site permission. Switching tabs or sites with the panel open loses it.
 */
export class NoTabAccessError extends Error {
  constructor() {
    super('WCAG Lens does not have access to this tab yet.');
    this.name = 'NoTabAccessError';
  }
}

/** Chrome's errors for pages no extension may script, e.g. chrome://, the new tab page, the Web Store. */
export function isBrowserPageError(message: string): boolean {
  return /chrome:\/\/|chrome-search:|chrome-extension:|devtools:|edge:\/\/|extensions gallery|cannot be scripted/i.test(
    message,
  );
}

/** True only when we can see the URL and it is a browser-internal page. */
export function isBrowserPage(url: string | undefined): boolean {
  return url !== undefined && url !== '' && !/^https?:|^file:/.test(url);
}

/** The match pattern that grants access to one site, e.g. https://www.example.org/*. */
export function originPattern(url: string): string {
  const u = new URL(url);
  return `${u.protocol}//${u.host}/*`;
}

/**
 * Turns Chrome's script-injection error into the error the user should see.
 * `url` is undefined when Chrome is hiding it because we have no access yet.
 */
export function toAccessError(message: string, url: string | undefined): Error {
  // Chrome hides the URL of browser pages too, so use its error to tell them apart.
  if (isBrowserPageError(message)) return new UnscannablePageError(BROWSER_PAGE_MESSAGE);
  // Otherwise, no URL means Chrome is hiding it because we have no access to this tab.
  if (!url) return new NoTabAccessError();
  if (url.startsWith('file:')) return new UnscannablePageError(FILE_ACCESS_MESSAGE);
  if (/permission|Cannot access|must request/i.test(message)) return new PermissionNeededError(url);
  return new Error(message);
}

export const SCAN_INTERRUPTED_MESSAGE =
  'The page changed while it was being scanned, for example by reloading or redirecting. Try again.';

export const SCAN_FAILED_MESSAGE = 'The scan could not finish on this page. Reload the page and try again.';

export const SCAN_NO_RESULT_MESSAGE = 'The scan did not finish. Reload the page and try again.';

/**
 * Turns an error from running axe (after it was injected) into a message for the user.
 * By then we know we have access, so a failure usually means the page changed under us.
 */
export function toScanRunError(message: string): Error {
  if (isBrowserPageError(message)) return new UnscannablePageError(BROWSER_PAGE_MESSAGE);
  // Chrome's errors when the frame or tab went away between injecting axe and running it.
  if (/frame with id .* (was removed|not found)|no tab with id|navigat|document .* (unloaded|changed)/i.test(message)) {
    return new Error(SCAN_INTERRUPTED_MESSAGE);
  }
  return new Error(SCAN_FAILED_MESSAGE);
}
