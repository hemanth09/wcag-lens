/** Runs before every test file (see vite.config.ts). */
import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';

// Messages are often shown next to a control *and* announced in the panel's live
// region. Text queries look at what is on screen; tests check announcements
// explicitly with liveRegion() from src/test/render.tsx.
configure({ defaultIgnore: 'script, style, [aria-live]' });

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
