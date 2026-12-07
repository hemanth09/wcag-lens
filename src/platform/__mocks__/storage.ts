/** In-memory fake used by vi.mock('@/platform/storage'). */
import { sanitizeSettings } from '@/core/settings/settings';
import type { Settings } from '@/core/types';

let stored: unknown;

export const protectStorage = vi.fn(async (): Promise<void> => undefined);
export const loadSettings = vi.fn(async (): Promise<Settings> => sanitizeSettings(stored));
export const saveSettings = vi.fn(async (settings: Settings): Promise<void> => {
  stored = settings;
});

/** Sets what is "already in storage" when the panel opens. */
export function seedStorage(value: Partial<Settings> | undefined): void {
  stored = value;
}
