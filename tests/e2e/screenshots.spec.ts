/**
 * Generates the README and Chrome Web Store screenshots (1280 × 800) from the
 * built extension: a made-up shop page on the left (fixtures/demo-page.html, which has
 * real-looking pictures and common failures), the side panel on the right.
 *
 * Run with `npm run screenshots`. It has its own Playwright config
 * (playwright.screenshots.config.ts), so normal test runs and CI never run it.
 * Images are written to docs/images/.
 */
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { BrowserContext, Page } from '@playwright/test';
import { expect, test } from './extension';

test.use({ access: 'granted', testPageFile: 'demo-page.html' });

const OUT = resolve(import.meta.dirname, '../../docs/images');
const WIDTH = 1280;
const HEIGHT = 800;
const PANEL_WIDTH = 420;

/** A PNG as a data URL, to place it in the compose page. */
function src(png: Buffer): string {
  return `data:image/png;base64,${png.toString('base64')}`;
}

/** Puts the page and panel screenshots side by side, like Chrome with the side panel open. */
async function compose(context: BrowserContext, page: Buffer, panel: Buffer, file: string): Promise<void> {
  const canvas = await context.newPage();
  await canvas.setViewportSize({ width: WIDTH, height: HEIGHT });
  await canvas.setContent(`
    <body style="margin:0;display:flex;background:#fff">
      <img alt="" src="${src(page)}" style="width:${WIDTH - PANEL_WIDTH - 1}px;height:${HEIGHT}px">
      <div style="width:1px;background:#b1b4b6"></div>
      <img alt="" src="${src(panel)}" style="width:${PANEL_WIDTH}px;height:${HEIGHT}px">
    </body>`);
  await canvas.waitForFunction(() => Array.from(document.images).every((img) => img.complete));
  mkdirSync(OUT, { recursive: true });
  await canvas.screenshot({ path: resolve(OUT, file) });
  await canvas.close();
}

async function setSizes(testPage: Page, panel: Page): Promise<void> {
  await testPage.setViewportSize({ width: WIDTH - PANEL_WIDTH - 1, height: HEIGHT });
  await panel.setViewportSize({ width: PANEL_WIDTH, height: HEIGHT });
}

test('scan results', async ({ context, testPage, panel }) => {
  await setSizes(testPage, panel);
  await panel.getByRole('button', { name: 'Scan this page' }).click();
  await expect(panel.getByRole('heading', { level: 1, name: /issues? found/ })).toBeVisible();
  // Show the start of the list, not the focus ring on the heading.
  await panel.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());

  await compose(context, await testPage.screenshot(), await panel.screenshot(), 'scan.png');
});

test('an issue shown on the page, with a suggested fix', async ({ context, testPage, panel }) => {
  await setSizes(testPage, panel);
  await panel.getByRole('button', { name: 'Scan this page' }).click();
  const toggle = panel.getByRole('button', { name: /Images must have alternative text/ });
  await toggle.click();
  // The first element in this (now open) issue, not in another, collapsed one.
  const row = panel.locator('article', { has: toggle }).locator('.node').first();
  await row.getByRole('button', { name: 'Explain & fix' }).click();
  const fix = panel.getByRole('region', { name: 'Suggested fix' });
  await expect(fix).toBeVisible();
  await row.getByRole('button', { name: 'Show on page' }).click();
  await expect(testPage.locator('[data-wcag-lens-highlight-card]')).toBeVisible();
  await testPage.waitForTimeout(800); // Let the smooth scroll settle.

  await row.scrollIntoViewIfNeeded();
  await panel.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await compose(context, await testPage.screenshot(), await panel.screenshot(), 'fix.png');
});
