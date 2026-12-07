import { screen, waitFor } from '@testing-library/react';
import { normalizeAxeResult } from '@/core/axe/normalize';
import { NoTabAccessError, PermissionNeededError, UnscannablePageError } from '@/core/scan/access';
import type { ScanResult } from '@/core/types';
import { requestAllSitesAccess, requestSiteAccess } from '@/platform/permissions';
import { scanTab } from '@/platform/scanner';
import { emitActiveTabChange } from '@/platform/__mocks__/tabs';
import { rawAxeResult } from '@/test/fixtures';
import { deferred } from '@/test/deferred';
import { liveRegion, renderPanel } from '@/test/render';
import { ScanView } from './ScanView';

vi.mock('@/platform/tabs');
vi.mock('@/platform/scanner');
vi.mock('@/platform/permissions');
vi.mock('@/platform/storage');

const result: ScanResult = normalizeAxeResult(rawAxeResult, 'Example page');

describe('ScanView', () => {
  it('explains what it does before the first scan', () => {
    renderPanel(<ScanView />);
    expect(screen.getByRole('heading', { level: 1, name: 'Check this page for accessibility issues' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Scan this page' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Copy report' })).not.toBeInTheDocument();
  });

  it('scans, announces the result and moves focus to the results heading', async () => {
    vi.mocked(scanTab).mockResolvedValue(result);
    const { user } = renderPanel(<ScanView />);

    await user.click(screen.getByRole('button', { name: 'Scan this page' }));

    const heading = await screen.findByRole('heading', { level: 1, name: '3 issues found' });
    expect(heading).toHaveFocus();
    expect(screen.getByText('Example page')).toBeVisible();
    await waitFor(() => expect(liveRegion()).toHaveTextContent('Scan complete. 3 issues found.'));
    expect(screen.getByRole('button', { name: 'Scan again' })).toBeEnabled();
  });

  it('disables the scan button while a scan is running', async () => {
    const scan = deferred<ScanResult>();
    vi.mocked(scanTab).mockReturnValue(scan.promise);
    const { user } = renderPanel(<ScanView />);

    await user.click(screen.getByRole('button', { name: 'Scan this page' }));
    expect(screen.getByRole('button', { name: 'Scanning…' })).toBeDisabled();

    scan.resolve(result);
    expect(await screen.findByRole('button', { name: 'Scan again' })).toBeEnabled();
  });

  it('filters issues by impact with toggle buttons', async () => {
    vi.mocked(scanTab).mockResolvedValue(result);
    const { user } = renderPanel(<ScanView />);
    await user.click(screen.getByRole('button', { name: 'Scan this page' }));

    const filters = await screen.findByRole('group', { name: 'Filter by impact' });
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Serious 0' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Moderate 1' }));
    expect(screen.getByRole('button', { name: 'Moderate 1' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.getByRole('button', { name: /All page content should be contained by landmarks/ })).toBeVisible();
    expect(filters).toBeVisible();
  });

  it('says when some frames could not be tested', async () => {
    vi.mocked(scanTab).mockResolvedValue({ ...result, untestedFrames: 2 });
    const { user } = renderPanel(<ScanView />);
    await user.click(screen.getByRole('button', { name: 'Scan this page' }));
    expect(await screen.findByText(/2 frames on this page could not be tested/)).toBeVisible();
    await waitFor(() =>
      expect(liveRegion()).toHaveTextContent('Scan complete. 3 issues found. 2 frames on this page could not be tested'),
    );
  });

  it('keeps a fix when the filter changes', async () => {
    vi.mocked(scanTab).mockResolvedValue(result);
    const { user } = renderPanel(<ScanView />);
    await user.click(screen.getByRole('button', { name: 'Scan this page' }));
    await user.click(await screen.findByRole('button', { name: /All page content should be contained by landmarks/ }));
    await user.click(screen.getByRole('button', { name: 'Explain & fix' }));
    expect(await screen.findByRole('region', { name: 'Suggested fix' })).toBeVisible();

    await user.click(screen.getByRole('button', { name: /^Critical/ }));
    await user.click(screen.getByRole('button', { name: 'All' }));

    expect(screen.getByRole('region', { name: 'Suggested fix' })).toBeVisible();
  });

  it('offers "Allow on all sites" when it has no access to the tab', async () => {
    vi.mocked(scanTab).mockRejectedValueOnce(new NoTabAccessError()).mockResolvedValueOnce(result);
    const { user } = renderPanel(<ScanView />);

    await user.click(screen.getByRole('button', { name: 'Scan this page' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('WCAG Lens needs access to this tab.');

    await user.click(screen.getByRole('button', { name: 'Allow on all sites and scan' }));
    expect(requestAllSitesAccess).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('heading', { name: '3 issues found' })).toBeVisible();
  });

  it('asks for just the current site when it needs permission', async () => {
    vi.mocked(scanTab)
      .mockRejectedValueOnce(new PermissionNeededError('https://www.example.org/apply'))
      .mockResolvedValueOnce(result);
    const { user } = renderPanel(<ScanView />);

    await user.click(screen.getByRole('button', { name: 'Scan this page' }));
    expect(await screen.findByText('www.example.org')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Allow and scan' }));
    expect(requestSiteAccess).toHaveBeenCalledWith('https://www.example.org/apply');
    expect(await screen.findByRole('heading', { name: '3 issues found' })).toBeVisible();
  });

  it('says so when the user refuses site access', async () => {
    vi.mocked(scanTab).mockRejectedValueOnce(new PermissionNeededError('https://www.example.org/'));
    vi.mocked(requestSiteAccess).mockResolvedValueOnce(false);
    const { user } = renderPanel(<ScanView />);

    await user.click(screen.getByRole('button', { name: 'Scan this page' }));
    await user.click(await screen.findByRole('button', { name: 'Allow and scan' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Access was not granted');
    await waitFor(() => expect(liveRegion()).toHaveTextContent('Access was not granted, so this site cannot be scanned.'));
  });

  it('says so when the user refuses access to all sites', async () => {
    vi.mocked(scanTab).mockRejectedValueOnce(new NoTabAccessError());
    vi.mocked(requestAllSitesAccess).mockResolvedValueOnce(false);
    const { user } = renderPanel(<ScanView />);

    await user.click(screen.getByRole('button', { name: 'Scan this page' }));
    await user.click(await screen.findByRole('button', { name: 'Allow on all sites and scan' }));

    await waitFor(() => expect(liveRegion()).toHaveTextContent('Access to all sites was not granted. Nothing was scanned.'));
    expect(screen.getByRole('button', { name: 'Allow on all sites and scan' })).toBeVisible();
  });

  it('removes old results when scanning again fails', async () => {
    vi.mocked(scanTab).mockResolvedValueOnce(result).mockRejectedValueOnce(new Error('The page changed while it was being scanned.'));
    const { user } = renderPanel(<ScanView />);
    await user.click(screen.getByRole('button', { name: 'Scan this page' }));
    await screen.findByRole('heading', { name: '3 issues found' });

    await user.click(screen.getByRole('button', { name: 'Scan again' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('The page changed while it was being scanned.');
    expect(screen.queryByRole('heading', { name: '3 issues found' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Copy report' })).not.toBeInTheDocument();
  });

  it('shows why a browser page cannot be scanned', async () => {
    vi.mocked(scanTab).mockRejectedValueOnce(new UnscannablePageError('This is a browser page.'));
    const { user } = renderPanel(<ScanView />);

    await user.click(screen.getByRole('button', { name: 'Scan this page' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('This is a browser page.');
  });

  it('clears results when the user switches tab, so they never describe the wrong page', async () => {
    vi.mocked(scanTab).mockResolvedValue(result);
    const { user } = renderPanel(<ScanView />);
    await user.click(screen.getByRole('button', { name: 'Scan this page' }));
    await screen.findByRole('heading', { name: '3 issues found' });

    emitActiveTabChange();

    expect(await screen.findByRole('heading', { name: 'Check this page for accessibility issues' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: '3 issues found' })).not.toBeInTheDocument();
  });

  it('ignores a slow scan that finishes after the user has moved on', async () => {
    const scan = deferred<ScanResult>();
    vi.mocked(scanTab).mockReturnValue(scan.promise);
    const { user } = renderPanel(<ScanView />);

    await user.click(screen.getByRole('button', { name: 'Scan this page' }));
    emitActiveTabChange();
    scan.resolve(result);

    await waitFor(() => expect(screen.getByRole('button', { name: 'Scan this page' })).toBeEnabled());
    expect(screen.queryByRole('heading', { name: '3 issues found' })).not.toBeInTheDocument();
  });

  it('copies a Markdown report and announces it', async () => {
    vi.mocked(scanTab).mockResolvedValue(result);
    const { user } = renderPanel(<ScanView />);
    await user.click(screen.getByRole('button', { name: 'Scan this page' }));

    await user.click(await screen.findByRole('button', { name: 'Copy report' }));

    expect(await navigator.clipboard.readText()).toContain('# Accessibility report: Example page');
    await waitFor(() => expect(liveRegion()).toHaveTextContent('Report copied to clipboard as Markdown.'));
  });
});
