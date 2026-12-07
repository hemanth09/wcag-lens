import type { OnDeviceStatus } from '@/ai/onDevice';
import type { AiMode } from '@/core/types';
import { revokeClaudeAccess } from '@/platform/permissions';
import { useSettings } from '../../context/SettingsContext';
import { useOnDeviceStatus } from '../../hooks/useOnDeviceStatus';

const MODES: { value: AiMode; label: string; hint: string }[] = [
  {
    value: 'auto',
    label: 'On-device AI (recommended)',
    hint: 'Free and private. Uses Gemini Nano built into Chrome. Falls back to built-in guidance if your device does not support it.',
  },
  {
    value: 'claude',
    label: 'Claude with your own API key',
    hint: 'Better suggestions. The failing HTML snippet, with personal data removed, is sent to Anthropic only when you click "Explain & fix". Chrome asks for permission to contact api.anthropic.com the first time.',
  },
  { value: 'off', label: 'No AI', hint: 'Use only the built-in, hand-written guidance.' },
];

const STATUS_TEXT: Record<OnDeviceStatus, string> = {
  available: 'Ready on this device.',
  downloadable: 'Supported. The model downloads the first time you use it.',
  downloading: 'Downloading the model…',
  unavailable: 'Not available on this device. It needs desktop Chrome 138 or later and enough storage and memory.',
};

export function AiModeFieldset() {
  const { settings, updateSettings } = useSettings();
  const aiStatus = useOnDeviceStatus();

  // Choosing a mode never opens a permission prompt: arrow keys select radios as
  // they move, so keyboard users would hit one just by passing Claude. Access to
  // api.anthropic.com is asked for when it is first needed, on "Explain & fix"
  // or when a key is tested.
  const selectMode = (aiMode: AiMode) => {
    if (aiMode !== 'claude' && settings.aiMode === 'claude') {
      // Leaving Claude mode: give the permission back (R4). The key stays saved.
      revokeClaudeAccess().catch(console.error);
    }
    updateSettings({ aiMode });
  };

  return (
    <fieldset>
      <legend>AI suggestions</legend>
      {MODES.map((mode) => (
        <div className="radio" key={mode.value}>
          <input
            type="radio"
            id={`mode-${mode.value}`}
            name="ai-mode"
            checked={settings.aiMode === mode.value || (mode.value === 'auto' && settings.aiMode === 'on-device')}
            onChange={() => selectMode(mode.value)}
            aria-describedby={`mode-${mode.value}-hint`}
          />
          <label htmlFor={`mode-${mode.value}`}>{mode.label}</label>
          <p id={`mode-${mode.value}-hint`} className="hint">
            {mode.hint}
            {mode.value === 'auto' && <> Status: {STATUS_TEXT[aiStatus]}</>}
          </p>
        </div>
      ))}
    </fieldset>
  );
}
