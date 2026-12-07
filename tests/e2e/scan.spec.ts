/**
 * The main journey, with site access granted (as after a toolbar click or
 * "Allow on all sites"): scan, read results, show an element, get a fix.
 */
import { expect, test } from './extension';

test.use({ access: 'granted' });

test('scans the page and lists issues, most severe first', async ({ panel }) => {
  const errors: string[] = [];
  panel.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  panel.on('pageerror', (err) => errors.push(err.message));

  await panel.getByRole('button', { name: 'Scan this page' }).click();

  const heading = panel.getByRole('heading', { level: 1, name: /\d+ issues? found/ });
  await expect(heading).toBeFocused();
  await expect(panel.getByText('WCAG Lens test page')).toBeVisible();

  for (const rule of [
    'Images must have alternative text',
    'Form elements must have labels',
    'Buttons must have discernible text',
    'Links must have discernible text',
    'Elements must meet minimum color contrast ratio thresholds',
    '<html> element must have a lang attribute',
    'Heading levels should only increase by one',
  ]) {
    await expect(panel.getByRole('button', { name: new RegExp(escapeRegExp(rule)) })).toBeVisible();
  }

  const impacts = await panel.locator('.issue-title .impact-badge').allTextContents();
  const order = ['critical', 'serious', 'moderate', 'minor'];
  const ranks = impacts.map((impact) => order.indexOf(impact));
  expect(ranks.every((rank, i) => i === 0 || ranks[i - 1] <= rank)).toBe(true);

  await expect(panel.getByRole('status').first()).toContainText(/Scan complete\. \d+ issues? found\./);
  expect(errors).toEqual([]);
});

test('"Show on page" scrolls to the element and marks it with a box over the page', async ({ panel, testPage }) => {
  await panel.getByRole('button', { name: 'Scan this page' }).click();
  await panel.getByRole('button', { name: /Images must have alternative text/ }).click();
  const show = panel.getByRole('button', { name: 'Show on page' }).first();
  await show.click();

  const marker = testPage.locator('[data-wcag-lens-highlight="shown"]');
  await expect(marker).toBeVisible();
  // The box covers the image, with a little padding.
  const image = await testPage.locator('#chart').boundingBox();
  const box = await marker.boundingBox();
  expect(box && image && box.x <= image.x && box.y <= image.y).toBe(true);
  expect(box && image && box.x + box.width >= image.x + image.width).toBe(true);

  // Clicking again keeps one box, then it goes, and the element was never restyled.
  await show.click();
  await expect(testPage.locator('[data-wcag-lens-highlight]')).toHaveCount(1);
  await expect(testPage.locator('[data-wcag-lens-highlight]')).toHaveCount(0, { timeout: 9000 });
  expect(await testPage.locator('#chart').evaluate((el: HTMLElement) => el.style.outline)).toBe('');
});

test('"Show on page" marks a visually hidden skip link and explains why it cannot be seen', async ({ panel, testPage }) => {
  await panel.getByRole('button', { name: 'Scan this page' }).click();
  await panel.getByRole('button', { name: /All page content should be contained by landmarks/ }).click();
  const row = panel.locator('.node', { hasText: 'class="skip-link"' });
  await row.getByRole('button', { name: 'Show on page' }).click();

  await expect(row.getByText(/hidden on the page until it is used/)).toBeVisible();
  const marker = testPage.locator('[data-wcag-lens-highlight="hidden"]');
  await expect(marker).toBeVisible();
  const box = await marker.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(24);
  expect(box?.height).toBeGreaterThanOrEqual(24);

  // A details card like axe DevTools, with the role and name axe computed in the page.
  const card = testPage.locator('[data-wcag-lens-highlight-card]');
  await expect(card).toBeVisible();
  await expect(card).toContainText('a#skip.skip-link');
  await expect(card).toContainText('1 × 1');
  await expect(card).toContainText(/Role\s*link/);
  await expect(card).toContainText(/Accessible text\s*Skip to main content/);
});

test('scans inside iframes it has access to, and counts the ones it cannot test', async ({ panel }) => {
  await panel.getByRole('button', { name: 'Scan this page' }).click();
  await panel.getByRole('button', { name: /Images must have alternative text/ }).click();

  await expect(panel.getByText(/^<img id="framed-img"/)).toBeVisible();
  await expect(panel.getByText('2 frames on this page could not be tested, so any issues inside them are not listed.', { exact: true })).toBeVisible();
});

test('"Explain & fix" gives labelled built-in guidance with no AI available', async ({ panel }) => {
  await panel.getByRole('button', { name: 'Scan this page' }).click();
  await panel.getByRole('button', { name: /Form elements must have labels/ }).click();
  await panel.getByRole('button', { name: 'Explain & fix' }).first().click();

  const fix = panel.getByRole('region', { name: 'Suggested fix' });
  await expect(fix).toContainText('Built-in guidance');
  await expect(fix).toContainText('<label for="email">');
});

test('copies a Markdown report', async ({ context, panel }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await panel.getByRole('button', { name: 'Scan this page' }).click();
  await panel.getByRole('button', { name: 'Copy report' }).click();

  const report = await panel.evaluate(() => navigator.clipboard.readText());
  expect(report).toContain('# Accessibility report: WCAG Lens test page');
  expect(report).toContain('`#email`');
});

test('clears results when the scanned page navigates', async ({ panel, testPage }) => {
  // In real use the scanned page is the active tab beside the side panel.
  // Here the panel is a tab, so make the test page active before scanning.
  await testPage.bringToFront();
  await panel.getByRole('button', { name: 'Scan this page' }).click();
  await expect(panel.getByRole('heading', { name: /issues? found/ })).toBeVisible();

  await testPage.reload();

  await expect(panel.getByRole('heading', { name: 'Check this page for accessibility issues' })).toBeVisible();
});

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

test('scripts run inside the page cannot read stored settings or the API key (R3)', async ({ panel }) => {
  await panel.evaluate(() => chrome.storage.local.set({ settings: { claudeApiKey: 'sk-ant-e2e-secret' } }));

  const fromPage = await panel.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const [injection] = await chrome.scripting.executeScript({
      target: { tabId: tab.id! },
      func: async () => {
        try {
          return JSON.stringify(await chrome.storage.local.get(null));
        } catch (err) {
          return `blocked: ${err instanceof Error ? err.message : String(err)}`;
        }
      },
    });
    return String(injection?.result);
  });

  expect(fromPage).not.toContain('sk-ant-e2e-secret');
});
