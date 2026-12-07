import { DEFAULT_SETTINGS } from '@/core/settings/settings';
import { aiBadgeText } from './aiBadgeText';

describe('aiBadgeText', () => {
  it('describes each engine honestly', () => {
    expect(aiBadgeText({ ...DEFAULT_SETTINGS, aiMode: 'off' }, 'available')).toMatch(/AI off/);
    expect(aiBadgeText({ ...DEFAULT_SETTINGS, aiMode: 'claude' }, 'available')).toMatch(/no key added/);
    expect(aiBadgeText({ ...DEFAULT_SETTINGS, aiMode: 'claude', claudeApiKey: 'k' }, 'unavailable')).toMatch(/your API key/);
    expect(aiBadgeText(DEFAULT_SETTINGS, 'available')).toMatch(/on-device \(private\)/);
    expect(aiBadgeText(DEFAULT_SETTINGS, 'downloadable')).toMatch(/downloads on first use/);
    expect(aiBadgeText(DEFAULT_SETTINGS, 'unavailable')).toMatch(/unavailable/);
  });
});
