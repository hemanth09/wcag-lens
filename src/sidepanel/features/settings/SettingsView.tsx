import { AiModeFieldset } from './AiModeFieldset';
import { ClaudeKeyFieldset } from './ClaudeKeyFieldset';
import { PrivacySummary } from './PrivacySummary';
import { StackFieldset } from './StackFieldset';

export function SettingsView() {
  return (
    <main className="settings">
      <h1>Settings</h1>
      <AiModeFieldset />
      <StackFieldset />
      <ClaudeKeyFieldset />
      <PrivacySummary />
    </main>
  );
}
