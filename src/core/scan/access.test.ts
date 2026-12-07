import { isBrowserPage, isBrowserPageError, NoTabAccessError, originPattern, PermissionNeededError, SCAN_FAILED_MESSAGE, SCAN_INTERRUPTED_MESSAGE, toAccessError, toScanRunError, UnscannablePageError } from './access';

describe('isBrowserPage', () => {
  it('flags browser pages only when the URL is visible', () => {
    expect(isBrowserPage('chrome://settings')).toBe(true);
    expect(isBrowserPage('https://www.example.org/')).toBe(false);
    expect(isBrowserPage('file:///home/me/page.html')).toBe(false);
    // A hidden URL means "no access yet", not "browser page".
    expect(isBrowserPage(undefined)).toBe(false);
  });
});

describe('isBrowserPageError', () => {
  it("recognises Chrome's errors for pages no extension can scan", () => {
    expect(isBrowserPageError('Cannot access a chrome:// URL')).toBe(true);
    expect(isBrowserPageError('The extensions gallery cannot be scripted.')).toBe(true);
  });

  it('does not confuse a missing permission with a browser page', () => {
    expect(
      isBrowserPageError(
        'Cannot access contents of the page. Extension manifest must request permission to access the respective host.',
      ),
    ).toBe(false);
  });
});

describe('toAccessError', () => {
  const denied = 'Cannot access contents of the page. Extension manifest must request permission to access the respective host.';

  it('tells browser pages apart even when the URL is hidden', () => {
    expect(toAccessError('Cannot access a chrome:// URL', undefined)).toBeInstanceOf(UnscannablePageError);
  });

  it('treats a hidden URL as "no access to this tab yet", not as a browser page', () => {
    expect(toAccessError(denied, undefined)).toBeInstanceOf(NoTabAccessError);
  });

  it('explains how to allow file URLs', () => {
    expect(toAccessError(denied, 'file:///tmp/a.html').message).toMatch(/Allow access to file URLs/);
  });

  it('asks for just this site when the URL is visible', () => {
    const err = toAccessError(denied, 'https://www.example.org/apply');
    expect(err).toBeInstanceOf(PermissionNeededError);
    expect((err as PermissionNeededError).origin).toBe('https://www.example.org/apply');
  });
});

describe('originPattern', () => {
  it('grants one site only', () => {
    expect(originPattern('https://www.example.org/apply?x=1')).toBe('https://www.example.org/*');
  });
});

describe('toScanRunError', () => {
  it('replaces raw Chrome errors with a plain explanation', () => {
    const err = toScanRunError('Frame with ID 0 was removed.');
    expect(err.message).toBe(SCAN_INTERRUPTED_MESSAGE);
    expect(err.message).not.toMatch(/Frame with ID/);
  });

  it('does not blame a page change for other failures', () => {
    expect(toScanRunError('axe.run is not a function').message).toBe(SCAN_FAILED_MESSAGE);
    expect(toScanRunError('No tab with id: 12.').message).toBe(SCAN_INTERRUPTED_MESSAGE);
  });

  it('still recognises a browser page', () => {
    expect(toScanRunError('Cannot access a chrome:// URL')).toBeInstanceOf(UnscannablePageError);
  });
});
