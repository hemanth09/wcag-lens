/**
 * Playwright fixtures for testing the built extension in Chromium.
 *
 * How it works (Playwright can't click the toolbar icon or open the real side panel):
 * 1. Launch Chromium with dist/ loaded as an unpacked extension.
 * 2. Serve the broken test page at https://wcag-lens.test/ with page.route (no server needed).
 * 3. Open the panel's own page, chrome-extension://<id>/sidepanel.html, in a second tab.
 * 4. Make chrome.tabs.query({ active: true }) inside the panel return the test page's
 *    tab, because the panel tab itself is the active one here.
 *
 * Two variants, chosen per spec with test.use({ access }):
 * - 'real':    dist/ exactly as it ships. No site access at all, because activeTab is
 *              only granted by a toolbar click. This is the variant that catches access bugs.
 * - 'granted': a copy of dist/ whose manifest also has host_permissions for all sites,
 *              standing in for "the user clicked the icon" or "Allow on all sites".
 *              On its own it hides access bugs (that's how an early access bug slipped through),
 *              so always keep the 'real' specs too.
 */
import { test as base, chromium, type BrowserContext, type Page } from '@playwright/test';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export const TEST_PAGE_URL = 'https://wcag-lens.test/apply';
const TEST_PAGE_HTML = readFileSync(resolve(import.meta.dirname, 'fixtures/broken-page.html'), 'utf8');
// Loaded in an iframe by the test page, to check that frames are scanned too.
const FRAME_HTML = readFileSync(resolve(import.meta.dirname, 'fixtures/frame.html'), 'utf8');
const DIST = resolve(import.meta.dirname, '../../dist');

export type Access = 'real' | 'granted';

interface WorkerFixtures {
  access: Access;
  extensionDir: string;
}

interface TestFixtures {
  context: BrowserContext;
  extensionId: string;
  /** The website being scanned. */
  testPage: Page;
  /** The extension's side panel, opened as a tab and pointed at `testPage`. */
  panel: Page;
}

/** Copies dist/ and grants host access in the manifest. */
function grantedCopy(): string {
  const dir = mkdtempSync(join(tmpdir(), 'wcag-lens-granted-'));
  cpSync(DIST, dir, { recursive: true });
  const manifestPath = join(dir, 'manifest.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as Record<string, unknown>;
  manifest.host_permissions = ['https://*/*', 'http://*/*'];
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  return dir;
}

export const test = base.extend<TestFixtures, WorkerFixtures>({
  access: ['real', { option: true, scope: 'worker' }],

  extensionDir: [
    async ({ access }, use) => {
      if (!existsSync(join(DIST, 'manifest.json'))) {
        throw new Error('dist/ is missing. Run `npm run build` before the end-to-end tests.');
      }
      if (access === 'real') {
        await use(DIST);
        return;
      }
      const dir = grantedCopy();
      await use(dir);
      rmSync(dir, { recursive: true, force: true });
    },
    { scope: 'worker' },
  ],

  context: async ({ extensionDir }, use) => {
    const context = await chromium.launchPersistentContext('', {
      // The full Chromium build: its new headless mode can load extensions.
      channel: 'chromium',
      args: [`--disable-extensions-except=${extensionDir}`, `--load-extension=${extensionDir}`],
    });
    await context.route('https://wcag-lens.test/**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: new URL(route.request().url()).pathname === '/frame.html' ? FRAME_HTML : TEST_PAGE_HTML,
      }),
    );
    await use(context);
    await context.close();
  },

  extensionId: async ({ context }, use) => {
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
    await use(new URL(worker.url()).host);
  },

  testPage: async ({ context }, use) => {
    // Reuse the blank tab Chromium opens, so the window has exactly two tabs.
    const page = context.pages()[0] ?? (await context.newPage());
    await page.goto(TEST_PAGE_URL);
    await use(page);
  },

  panel: async ({ context, extensionId, testPage }, use) => {
    const panel = await context.newPage();
    // Runs before the panel's own scripts. Without the `tabs` permission Chrome hides
    // other tabs' URLs, so pick "the tab that isn't the panel" (there are only two).
    await panel.addInitScript(() => {
      const original = chrome.tabs.query.bind(chrome.tabs);
      chrome.tabs.query = (async (info: chrome.tabs.QueryInfo) => {
        if (!info.active) return original(info);
        const self = await chrome.tabs.getCurrent();
        const others = (await original({})).filter((tab) => tab.id !== self?.id);
        return others.slice(0, 1);
      }) as typeof chrome.tabs.query;
    });
    await panel.goto(`chrome-extension://${extensionId}/sidepanel.html`);
    void testPage; // Declared as a dependency so the test page opens first.
    await use(panel);
  },
});

export { expect } from '@playwright/test';
