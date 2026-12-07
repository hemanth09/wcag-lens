/**
 * R6: the extension's own UI must pass WCAG 2.2 AA.
 *
 * Unlike the jsdom audit in App.test.tsx, this runs in real Chromium with the real
 * CSS, so it also checks colour contrast, in both the light and dark themes.
 */
import type { Page } from '@playwright/test';
import { expect, test } from './extension';

test.use({ access: 'granted' });

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

/**
 * Loads the bundled axe-core into the panel and runs it. The panel's CSP blocks
 * inline scripts, so axe is loaded from the extension's own URL.
 */
async function audit(panel: Page, extensionId: string): Promise<string[]> {
  const loaded = await panel.evaluate(() => 'axe' in window);
  if (!loaded) await panel.addScriptTag({ url: `chrome-extension://${extensionId}/axe.min.js` });
  return panel.evaluate(async (tags) => {
    const axe = (window as unknown as {
      axe: { run: (ctx: Document, opts: unknown) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> };
    }).axe;
    const { violations } = await axe.run(document, { runOnly: { type: 'tag', values: tags } });
    return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  }, TAGS);
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`${colorScheme} theme`, () => {
    test.beforeEach(async ({ panel }) => {
      await panel.emulateMedia({ colorScheme });
    });

    test('before a scan', async ({ panel, extensionId }) => {
      expect(await audit(panel, extensionId)).toEqual([]);
    });

    test('with results, filters, an open issue and a fix', async ({ panel, extensionId }) => {
      await panel.getByRole('button', { name: 'Scan this page' }).click();
      await panel.getByRole('button', { name: /Images must have alternative text/ }).click();
      await panel.getByRole('button', { name: 'Explain & fix' }).first().click();
      await expect(panel.getByRole('region', { name: 'Suggested fix' })).toBeVisible();

      expect(await audit(panel, extensionId)).toEqual([]);
    });

    test('with built-in guidance after the AI failed, and a notice saying why', async ({ context, panel, extensionId }) => {
      // Claude mode with a key.
      // Claude answers "rate limited, try again in 30 seconds".
      await context.route('https://api.anthropic.com/**', (route) =>
        route.fulfill({ status: 429, headers: { 'retry-after': '30' }, body: '{}' }),
      );
      await panel.evaluate(() =>
        chrome.storage.local.set({ settings: { aiMode: 'claude', claudeApiKey: 'sk-ant-e2e-test-key' } }),
      );
      await panel.reload();

      await panel.getByRole('button', { name: 'Scan this page' }).click();
      await panel.getByRole('button', { name: /Images must have alternative text/ }).click();
      await panel.getByRole('button', { name: 'Explain & fix' }).first().click();
      await expect(panel.getByRole('button', { name: 'Try AI again' })).toBeVisible();
      await expect(panel.getByText(/rate limit was reached\. You can try again in a moment/).first()).toBeVisible();
      await expect(panel.getByText(/You can ask again in \d+ seconds?\./).first()).toBeVisible();
      // The waiting state, with "Try AI again" aria-disabled, is part of what is audited.
      await expect(panel.getByRole('button', { name: 'Try AI again' })).toHaveAttribute('aria-disabled', 'true');

      expect(await audit(panel, extensionId)).toEqual([]);
    });

    test('in Settings', async ({ panel, extensionId }) => {
      await panel.getByRole('button', { name: 'Settings' }).click();
      await expect(panel.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();

      expect(await audit(panel, extensionId)).toEqual([]);
    });
  });
}
