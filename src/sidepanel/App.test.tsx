import { screen } from '@testing-library/react';
import axe from 'axe-core';
import { normalizeAxeResult } from '@/core/axe/normalize';
import { NoTabAccessError } from '@/core/scan/access';
import { scanTab } from '@/platform/scanner';
import { seedStorage } from '@/platform/__mocks__/storage';
import { rawAxeResult } from '@/test/fixtures';
import { renderPanel } from '@/test/render';
import { App } from './App';

vi.mock('@/platform/tabs');
vi.mock('@/platform/scanner');
vi.mock('@/platform/permissions');
vi.mock('@/platform/storage');

const result = normalizeAxeResult(rawAxeResult, 'Example page');

afterEach(() => seedStorage(undefined));

/**
 * Runs axe-core (the same engine WCAG Lens uses) against the rendered panel.
 * jsdom has no layout or CSS, so colour contrast can't be measured here: that
 * part of the R6 self-audit still has to run in a real browser.
 */
async function auditPanel(): Promise<string[]> {
  const { violations } = await axe.run(document.body, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] },
    rules: { 'color-contrast': { enabled: false } },
  });
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

describe('App', () => {
  it('keeps scan results when the user visits Settings and comes back', async () => {
    vi.mocked(scanTab).mockResolvedValue(result);
    const { user } = renderPanel(<App />);
    await user.click(screen.getByRole('button', { name: 'Scan this page' }));
    await screen.findByRole('heading', { name: '3 issues found' });

    await user.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: '3 issues found' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Back to results' }));
    expect(screen.getByRole('heading', { name: '3 issues found' })).toBeVisible();
  });
});

describe('accessibility of the panel itself (R6)', () => {
  it('has no axe violations before a scan', async () => {
    renderPanel(<App />);
    expect(await auditPanel()).toEqual([]);
  });

  it('has no axe violations with results, an open issue and a fix', async () => {
    vi.mocked(scanTab).mockResolvedValue(result);
    const { user } = renderPanel(<App />);
    await user.click(screen.getByRole('button', { name: 'Scan this page' }));
    await user.click(await screen.findByRole('button', { name: /Images must have alternative text/ }));
    await user.click(screen.getAllByRole('button', { name: 'Explain & fix' })[0]);
    await screen.findByRole('region', { name: 'Suggested fix' });

    expect(await auditPanel()).toEqual([]);
  });

  it('has no axe violations when the AI failed and built-in guidance is shown with a notice', async () => {
    seedStorage({ aiMode: 'claude', claudeApiKey: 'sk-ant-test-key-123456' });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 429 }));
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.mocked(scanTab).mockResolvedValue(result);
    const { user } = renderPanel(<App />);
    await user.click(screen.getByRole('button', { name: 'Scan this page' }));
    await user.click(await screen.findByRole('button', { name: /Images must have alternative text/ }));
    await user.click(screen.getAllByRole('button', { name: 'Explain & fix' })[0]);
    await screen.findByRole('button', { name: 'Try AI again' });

    expect(await auditPanel()).toEqual([]);
  });

  it('has no axe violations while waiting out the rate limit of Claude', async () => {
    seedStorage({ aiMode: 'claude', claudeApiKey: 'sk-ant-test-key-123456' });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 429, headers: { 'retry-after': '30' } }));
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.mocked(scanTab).mockResolvedValue(result);
    const { user } = renderPanel(<App />);
    await user.click(screen.getByRole('button', { name: 'Scan this page' }));
    await user.click(await screen.findByRole('button', { name: /Images must have alternative text/ }));
    await user.click(screen.getAllByRole('button', { name: 'Explain & fix' })[0]);
    const retry = await screen.findByRole('button', { name: 'Try AI again' });
    expect(retry).toHaveAttribute('aria-disabled', 'true');

    expect(await auditPanel()).toEqual([]);
  });

  it('has no axe violations when asking before the on-device model downloads', async () => {
    (globalThis as Record<string, unknown>).LanguageModel = {
      availability: async () => 'downloadable',
      create: () => new Promise(() => undefined),
    };
    vi.mocked(scanTab).mockResolvedValue(result);
    const { user } = renderPanel(<App />);
    await user.click(screen.getByRole('button', { name: 'Scan this page' }));
    await user.click(await screen.findByRole('button', { name: /Images must have alternative text/ }));
    await user.click(screen.getAllByRole('button', { name: 'Explain & fix' })[0]);
    await screen.findByRole('button', { name: 'Download and explain' });

    const violations = await auditPanel();
    delete (globalThis as Record<string, unknown>).LanguageModel;
    expect(violations).toEqual([]);
  });

  it('has no axe violations when some frames could not be tested', async () => {
    vi.mocked(scanTab).mockResolvedValue({ ...result, untestedFrames: 2 });
    const { user } = renderPanel(<App />);
    await user.click(screen.getByRole('button', { name: 'Scan this page' }));
    await screen.findByText(/2 frames on this page could not be tested/, { selector: 'p.small' });

    expect(await auditPanel()).toEqual([]);
  });

  it('has no axe violations when showing the access notice', async () => {
    vi.mocked(scanTab).mockRejectedValue(new NoTabAccessError());
    const { user } = renderPanel(<App />);
    await user.click(screen.getByRole('button', { name: 'Scan this page' }));
    await screen.findByRole('alert');

    expect(await auditPanel()).toEqual([]);
  });

  it('has no axe violations in Settings', async () => {
    const { user } = renderPanel(<App />);
    await user.click(screen.getByRole('button', { name: 'Settings' }));

    expect(await auditPanel()).toEqual([]);
  });
});
