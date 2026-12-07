import { DEFAULT_SETTINGS, maskKey, sanitizeSettings } from './settings';

describe('sanitizeSettings', () => {
  it('returns defaults for missing or corrupt data', () => {
    expect(sanitizeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings('nonsense')).toEqual(DEFAULT_SETTINGS);
  });

  it('drops values that are not allowed and keeps valid ones', () => {
    expect(
      sanitizeSettings({ aiMode: 'evil', stack: 'react', claudeApiKey: 42, claudeModel: '  ', extra: true }),
    ).toEqual({ ...DEFAULT_SETTINGS, stack: 'react' });
  });

  it('trims the key and model', () => {
    const s = sanitizeSettings({ aiMode: 'claude', claudeApiKey: ' sk-ant-x ', claudeModel: ' my-model ' });
    expect(s).toMatchObject({ aiMode: 'claude', claudeApiKey: 'sk-ant-x', claudeModel: 'my-model' });
  });
});

describe('maskKey', () => {
  it('never shows the middle of a key', () => {
    expect(maskKey('sk-ant-api03-abcdefghijklmnop-WXYZ')).toBe('sk-ant-…WXYZ');
    expect(maskKey('short')).toBe('••••');
    expect(maskKey('')).toBe('');
  });
});
