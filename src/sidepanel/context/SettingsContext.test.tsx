import { act, screen } from '@testing-library/react';
import { useState } from 'react';
import type { Settings } from '@/core/types';
import { loadSettings, saveSettings } from '@/platform/storage';
import { deferred } from '@/test/deferred';
import { renderPanel } from '@/test/render';
import { useSettings } from './SettingsContext';

vi.mock('@/platform/storage');

const STORED: Settings = { aiMode: 'claude', stack: 'html', claudeApiKey: 'sk-ant-stored-key-1234', claudeModel: 'm' };

/** A tiny consumer that shows the settings, can change the code style, and shows whether it was saved. */
function Probe() {
  const { settings, updateSettings } = useSettings();
  const [saved, setSaved] = useState('');
  return (
    <>
      <p>
        key:{settings.claudeApiKey} stack:{settings.stack} saved:{saved}
      </p>
      <button type="button" onClick={async () => setSaved(String(await updateSettings({ stack: 'govuk' })))}>
        Use GOV.UK
      </button>
    </>
  );
}

describe('SettingsProvider', () => {
  it('keeps the stored key when a change is made before settings have loaded', async () => {
    const load = deferred<Settings>();
    vi.mocked(loadSettings).mockReturnValueOnce(load.promise);
    const { user } = renderPanel(<Probe />);

    await user.click(screen.getByRole('button', { name: 'Use GOV.UK' }));
    expect(saveSettings).not.toHaveBeenCalled();

    await act(async () => load.resolve(STORED));

    expect(screen.getByText(/key:sk-ant-stored-key-1234 stack:govuk/)).toBeVisible();
    expect(saveSettings).toHaveBeenCalledTimes(1);
    expect(saveSettings).toHaveBeenCalledWith({ ...STORED, stack: 'govuk' });
  });

  it('never saves over storage it could not read', async () => {
    vi.mocked(loadSettings).mockRejectedValueOnce(new Error('storage unavailable'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { user } = renderPanel(<Probe />);
    await act(async () => undefined);

    await user.click(screen.getByRole('button', { name: 'Use GOV.UK' }));

    expect(screen.getByText(/stack:govuk/)).toBeVisible();
    expect(saveSettings).not.toHaveBeenCalled();
    expect(await screen.findByText(/saved:false/)).toBeVisible();
  });

  it('tells the caller when a change was saved, including one queued while loading', async () => {
    const load = deferred<Settings>();
    vi.mocked(loadSettings).mockReturnValueOnce(load.promise);
    const { user } = renderPanel(<Probe />);
    await user.click(screen.getByRole('button', { name: 'Use GOV.UK' }));
    expect(screen.getByText(/saved:$/)).toBeVisible();

    await act(async () => load.resolve(STORED));

    expect(await screen.findByText(/saved:true/)).toBeVisible();
  });

  it('tells the caller when saving failed', async () => {
    vi.mocked(saveSettings).mockRejectedValueOnce(new Error('quota'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { user } = renderPanel(<Probe />);
    await act(async () => undefined);

    await user.click(screen.getByRole('button', { name: 'Use GOV.UK' }));

    expect(await screen.findByText(/saved:false/)).toBeVisible();
  });
});
