import { useState } from 'react';
import { testClaudeKey } from '@/ai/claude';
import { DEFAULT_CLAUDE_MODEL, maskKey } from '@/core/settings/settings';
import { requestClaudeAccess, revokeClaudeAccess } from '@/platform/permissions';
import { useAnnounce } from '../../context/AnnouncerContext';
import { useSettings } from '../../context/SettingsContext';

export function ClaudeKeyFieldset() {
  const { settings, updateSettings } = useSettings();
  const [keyDraft, setKeyDraft] = useState('');
  const announce = useAnnounce();
  const [message, setMessage] = useState('');
  // Shown under the field and announced through the panel's live region.
  const show = (text: string) => {
    setMessage(text);
    announce(text);
  };
  const [busy, setBusy] = useState(false);

  const saveKey = async () => {
    const key = keyDraft.trim();
    if (!key) return;
    setBusy(true);
    show('Checking key…');
    try {
      // First await in the click handler, so Chrome still sees the user gesture.
      if (!(await requestClaudeAccess())) throw new Error('Permission to contact api.anthropic.com was not granted.');
      await testClaudeKey(key, settings.claudeModel);
      const saved = await updateSettings({ claudeApiKey: key, aiMode: 'claude' });
      setKeyDraft('');
      show(
        saved
          ? 'Key saved and working.'
          : 'The key works, but it could not be saved on this device. It will be forgotten when you close the panel.',
      );
    } catch (err) {
      // The key was not saved (this form only shows when none is), so there is
      // no reason to keep access to Anthropic (R4).
      revokeClaudeAccess().catch(console.error);
      show(err instanceof Error ? err.message : 'That key did not work.');
    } finally {
      setBusy(false);
    }
  };

  const removeKey = () => {
    updateSettings({ claudeApiKey: '', aiMode: settings.aiMode === 'claude' ? 'auto' : settings.aiMode });
    // No key, no need to reach Anthropic: give the permission back (R4).
    revokeClaudeAccess().catch(console.error);
    show('Key removed from this device.');
  };

  return (
    <fieldset>
      <legend>Claude API key</legend>
      {settings.claudeApiKey ? (
        <p>
          Saved key: <code>{maskKey(settings.claudeApiKey)}</code>{' '}
          <button type="button" className="link-button" onClick={removeKey}>
            Remove key
          </button>
        </p>
      ) : (
        <>
          <label htmlFor="api-key">API key</label>
          <p id="api-key-hint" className="hint">
            Create a separate key for this extension and set a monthly spending limit in the Anthropic Console.
          </p>
          <input
            id="api-key"
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={keyDraft}
            onChange={(e) => setKeyDraft(e.target.value)}
            aria-describedby="api-key-hint"
          />
          <button type="button" className="primary" onClick={saveKey} disabled={busy || !keyDraft.trim()}>
            Test and save key
          </button>
        </>
      )}
      <label htmlFor="model">Model</label>
      <input
        id="model"
        type="text"
        spellCheck={false}
        value={settings.claudeModel}
        placeholder={DEFAULT_CLAUDE_MODEL}
        onChange={(e) => updateSettings({ claudeModel: e.target.value.trim() })}
      />
      {message && <p className="small">{message}</p>}
    </fieldset>
  );
}
