import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { AnnouncerProvider } from '@/sidepanel/context/AnnouncerContext';
import { ClaudeWaitProvider } from '@/sidepanel/context/ClaudeWaitContext';
import { SettingsProvider } from '@/sidepanel/context/SettingsContext';

/**
 * Renders a side panel component inside the same providers as main.tsx.
 * Tests that use this must mock src/platform (vi.mock('@/platform/…')), which
 * swaps in the in-memory fakes from src/platform/__mocks__.
 */
export function renderPanel(ui: ReactElement) {
  // userEvent.setup() also installs a working fake clipboard.
  const user = userEvent.setup();
  const view = render(
    <AnnouncerProvider>
      <SettingsProvider>
        <ClaudeWaitProvider>{ui}</ClaudeWaitProvider>
      </SettingsProvider>
    </AnnouncerProvider>,
  );
  return { user, ...view };
}

/** The panel's polite live region, where announcements are made. */
export function liveRegion(): HTMLElement {
  const region = document.querySelector<HTMLElement>('[role="status"][aria-live="polite"]');
  if (!region) throw new Error('No live region rendered.');
  return region;
}
