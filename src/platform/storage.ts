import { sanitizeSettings } from '@/core/settings/settings';
import type { Settings } from '@/core/types';

const SETTINGS_KEY = 'settings';

/**
 * By default Chrome lets scripts an extension runs inside web pages read
 * chrome.storage.local too. WCAG Lens runs axe inside every page it scans, and
 * settings hold the user's API key, so only the extension's own pages and
 * service worker may read it (R3). Safe to call more than once.
 */
export function protectStorage(): Promise<void> {
  return chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
}

/**
 * Settings live in chrome.storage.local: on this device only, never synced
 * to the user's Google account, and readable only by this extension.
 */
export async function loadSettings(): Promise<Settings> {
  // The service worker does this on start-up; repeat it in case the panel loads first.
  await protectStorage().catch(console.error);
  const stored = await chrome.storage.local.get(SETTINGS_KEY);
  return sanitizeSettings(stored[SETTINGS_KEY]);
}

export async function saveSettings(settings: Settings): Promise<void> {
  await chrome.storage.local.set({ [SETTINGS_KEY]: settings });
}
