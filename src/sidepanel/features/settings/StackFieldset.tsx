import type { TargetStack } from '@/core/types';
import { useSettings } from '../../context/SettingsContext';

const STACKS: { value: TargetStack; label: string }[] = [
  { value: 'html', label: 'HTML and CSS' },
  { value: 'react', label: 'React (JSX)' },
  { value: 'nunjucks', label: 'Nunjucks' },
  // Names the open-source library, not the government brand: WCAG Lens is independent.
  { value: 'govuk', label: 'govuk-frontend (Nunjucks macros)' },
];

export function StackFieldset() {
  const { settings, updateSettings } = useSettings();
  return (
    <fieldset>
      <legend>Write fixes for</legend>
      <label htmlFor="stack" className="visually-hidden">
        Code style for suggested fixes
      </label>
      <select
        id="stack"
        value={settings.stack}
        onChange={(e) => updateSettings({ stack: e.target.value as TargetStack })}
      >
        {STACKS.map((stack) => (
          <option key={stack.value} value={stack.value}>
            {stack.label}
          </option>
        ))}
      </select>
    </fieldset>
  );
}
