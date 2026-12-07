import { screen, waitFor } from '@testing-library/react';
import { requestClaudeAccess, revokeClaudeAccess } from '@/platform/permissions';
import { saveSettings } from '@/platform/storage';
import { seedStorage } from '@/platform/__mocks__/storage';
import { renderPanel } from '@/test/render';
import { SettingsView } from './SettingsView';

vi.mock('@/platform/permissions');
vi.mock('@/platform/storage');

const KEY = 'sk-ant-api03-abcdefghijklmnop-WXYZ';

function claudeReplies(status = 200) {
  return vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(
      status === 200 ? JSON.stringify({ content: [{ type: 'text', text: '{"explanation":"ok"}' }] }) : '{}',
      { status },
    ),
  );
}

afterEach(() => seedStorage(undefined));

describe('SettingsView', () => {
  it('starts on private on-device AI and explains why it may be unavailable', () => {
    renderPanel(<SettingsView />);
    expect(screen.getByRole('radio', { name: 'On-device AI (recommended)' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'On-device AI (recommended)' })).toHaveAccessibleDescription(
      /Not available on this device/,
    );
  });

  it('loads settings saved earlier', async () => {
    seedStorage({ aiMode: 'off', stack: 'govuk' });
    renderPanel(<SettingsView />);
    expect(await screen.findByRole('radio', { name: 'No AI' })).toBeChecked();
    expect(screen.getByRole('combobox', { name: 'Code style for suggested fixes' })).toHaveValue('govuk');
  });

  it('saves the AI mode and code style on this device', async () => {
    const { user } = renderPanel(<SettingsView />);

    await user.click(screen.getByRole('radio', { name: 'No AI' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Code style for suggested fixes' }), 'react');

    expect(screen.getByRole('radio', { name: 'No AI' })).toBeChecked();
    expect(saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ aiMode: 'off', stack: 'react' }));
  });

  it('lets keyboard users arrow past Claude without a permission prompt', async () => {
    const { user } = renderPanel(<SettingsView />);
    screen.getByRole('radio', { name: 'On-device AI (recommended)' }).focus();

    await user.keyboard('{ArrowDown}{ArrowDown}');

    expect(screen.getByRole('radio', { name: 'No AI' })).toBeChecked();
    expect(requestClaudeAccess).not.toHaveBeenCalled();
    expect(saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ aiMode: 'off' }));
  });

  it('tests a key before saving it, then shows it masked', async () => {
    const fetchSpy = claudeReplies(200);
    const { user } = renderPanel(<SettingsView />);
    const save = screen.getByRole('button', { name: 'Test and save key' });
    expect(save).toBeDisabled();

    await user.type(screen.getByLabelText('API key'), KEY);
    await user.click(save);

    expect(await screen.findByText('Key saved and working.')).toBeVisible();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByText('sk-ant-…WXYZ')).toBeVisible();
    expect(screen.queryByText(KEY)).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Claude with your own API key' })).toBeChecked();
    expect(saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ claudeApiKey: KEY, aiMode: 'claude' }));
  });

  it('does not save a key that Claude rejects', async () => {
    claudeReplies(401);
    const { user } = renderPanel(<SettingsView />);

    await user.type(screen.getByLabelText('API key'), 'sk-ant-wrong-key-000000');
    await user.click(screen.getByRole('button', { name: 'Test and save key' }));

    expect(await screen.findByText(/Your Claude API key was rejected/)).toBeVisible();
    expect(saveSettings).not.toHaveBeenCalled();
    expect(screen.getByLabelText('API key')).toHaveValue('sk-ant-wrong-key-000000');
  });

  it('does not claim the key was saved when saving fails', async () => {
    claudeReplies(200);
    vi.mocked(saveSettings).mockRejectedValueOnce(new Error('quota'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { user } = renderPanel(<SettingsView />);
    await screen.findByLabelText('API key');

    await user.type(screen.getByLabelText('API key'), KEY);
    await user.click(screen.getByRole('button', { name: 'Test and save key' }));

    expect(await screen.findByText(/The key works, but it could not be saved/)).toBeVisible();
    expect(screen.queryByText('Key saved and working.')).not.toBeInTheDocument();
  });

  it('gives back api.anthropic.com access when a key fails its test (R4)', async () => {
    claudeReplies(401);
    const { user } = renderPanel(<SettingsView />);

    await user.type(screen.getByLabelText('API key'), 'sk-ant-wrong-key-000000');
    await user.click(screen.getByRole('button', { name: 'Test and save key' }));

    await screen.findByText(/Your Claude API key was rejected/);
    expect(revokeClaudeAccess).toHaveBeenCalledTimes(1);
  });

  it('removes the key and leaves Claude mode', async () => {
    seedStorage({ aiMode: 'claude', claudeApiKey: KEY });
    const { user } = renderPanel(<SettingsView />);

    await user.click(await screen.findByRole('button', { name: 'Remove key' }));

    expect(screen.getByText('Key removed from this device.')).toBeVisible();
    expect(screen.getByLabelText('API key')).toHaveValue('');
    await waitFor(() =>
      expect(saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ claudeApiKey: '', aiMode: 'auto' })),
    );
  });

  it('gives back api.anthropic.com access when the key is removed (R4)', async () => {
    seedStorage({ aiMode: 'claude', claudeApiKey: KEY });
    const { user } = renderPanel(<SettingsView />);

    await user.click(await screen.findByRole('button', { name: 'Remove key' }));

    expect(revokeClaudeAccess).toHaveBeenCalledTimes(1);
  });

  it('gives back api.anthropic.com access when leaving Claude mode, and keeps the key', async () => {
    seedStorage({ aiMode: 'claude', claudeApiKey: KEY });
    const { user } = renderPanel(<SettingsView />);

    await user.click(await screen.findByRole('radio', { name: 'No AI' }));

    expect(revokeClaudeAccess).toHaveBeenCalledTimes(1);
    expect(screen.getByText('sk-ant-…WXYZ')).toBeVisible();
  });

  it('does not revoke anything when switching between non-Claude modes', async () => {
    const { user } = renderPanel(<SettingsView />);
    await user.click(screen.getByRole('radio', { name: 'No AI' }));
    expect(revokeClaudeAccess).not.toHaveBeenCalled();
  });
});
