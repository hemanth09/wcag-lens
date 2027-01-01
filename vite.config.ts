import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);

/**
 * Copies axe-core's prebuilt script into the extension so it can be injected
 * into pages with chrome.scripting.executeScript({ files: ['axe.js'] }).
 * Bundling it locally means no remote code is ever loaded (an MV3 requirement).
 *
 * This is axe-core's readable build, not axe.min.js: the Chrome Web Store flagged
 * the minified file as obfuscated code ("Red Titanium").
 */
function copyAxe(): Plugin {
  return {
    name: 'copy-axe-core',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'axe.js',
        source: readFileSync(require.resolve('axe-core/axe.js'), 'utf8'),
      });
    },
  };
}

/** Third-party code shipped in the extension, with the licence files that must go with it. */
export const BUNDLED_LICENCES = [
  { name: 'axe-core', files: ['LICENSE', 'LICENSE-3RD-PARTY.txt'] },
  { name: 'react', files: ['LICENSE'] },
  { name: 'react-dom', files: ['LICENSE'] },
  { name: 'scheduler', files: ['LICENSE'] },
];

/**
 * Writes THIRD-PARTY-NOTICES.txt into the extension. The build does not
 * reliably keep licence comments from bundled code, but the MIT and MPL licences require their
 * notices to travel with every copy, so they are collected here from each
 * package's own licence files.
 */
function thirdPartyNotices(): Plugin {
  return {
    name: 'third-party-notices',
    generateBundle() {
      const sections = BUNDLED_LICENCES.map(({ name, files }) => {
        const dir = resolve(import.meta.dirname, 'node_modules', name);
        const { version } = JSON.parse(readFileSync(resolve(dir, 'package.json'), 'utf8')) as { version: string };
        const texts = files.map((file) => readFileSync(resolve(dir, file), 'utf8').trim());
        return [`${name} ${version}`, '='.repeat(60), ...texts].join('\n\n');
      });
      this.emitFile({
        type: 'asset',
        fileName: 'THIRD-PARTY-NOTICES.txt',
        source: ['WCAG Lens includes the following third-party software.', ...sections].join('\n\n\n') + '\n',
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), copyAxe(), thirdPartyNotices()],
  resolve: {
    // Keep in sync with "paths" in tsconfig.json.
    alias: { '@': resolve(import.meta.dirname, 'src') },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    // Ship readable code, so store reviewers and users can check it against the source (R8).
    minify: false,
    rollupOptions: {
      input: {
        sidepanel: resolve(import.meta.dirname, 'sidepanel.html'),
        background: resolve(import.meta.dirname, 'src/background/index.ts'),
      },
      output: {
        entryFileNames: (chunk) =>
          chunk.name === 'background' ? 'background.js' : 'assets/[name]-[hash].js',
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    // Unit tests sit next to the code they test; tests/ holds repo-wide checks.
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.ts'],
    setupFiles: ['src/test/setup.ts'],
    restoreMocks: true,
  },
});
