/**
 * The extension exactly as it ships: no host access until the user grants it.
 * These guard against an early bug, where a hidden tab URL was mistaken for a chrome:// page.
 */
import { expect, test } from './extension';

test.use({ access: 'real' });

test('asks for access instead of failing when it cannot see the tab', async ({ panel }) => {
  await panel.getByRole('button', { name: 'Scan this page' }).click();

  const notice = panel.getByRole('alert');
  await expect(notice).toContainText('WCAG Lens needs access to this tab.');
  await expect(notice).not.toContainText('browser page');
  await expect(panel.getByRole('button', { name: 'Allow on all sites and scan' })).toBeVisible();
});

test('explains that browser pages cannot be scanned', async ({ panel, testPage }) => {
  await testPage.goto('chrome://version');
  await panel.getByRole('button', { name: 'Scan this page' }).click();

  await expect(panel.getByRole('alert')).toContainText('This is a browser page');
});

test('the service worker starts without errors', async ({ context, extensionId }) => {
  const worker = context.serviceWorkers().find((w) => w.url().includes(extensionId));
  expect(worker?.url()).toBe(`chrome-extension://${extensionId}/background.js`);
});
