import { defineConfig } from '@playwright/test';
import base from './playwright.config';

/**
 * Regenerates the README and Chrome Web Store screenshots in docs/images.
 * Run with `npm run screenshots`, which builds first. Kept apart from the main
 * config so normal test runs and CI never touch the images.
 */
export default defineConfig({
  ...base,
  testIgnore: undefined,
  testMatch: 'screenshots.spec.ts',
  retries: 0,
});
