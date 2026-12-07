import { defineConfig } from '@playwright/test';

/**
 * End-to-end tests of the built extension (dist/). Run `npm run build` first,
 * or use `npm run test:e2e`, which builds for you.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  // Screenshots have their own config (playwright.screenshots.config.ts), so a plain
  // `playwright test` never overwrites the images in docs/images.
  testIgnore: 'screenshots.spec.ts',
  // Each test launches its own browser with the extension, so keep runs predictable.
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 30_000,
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
});
