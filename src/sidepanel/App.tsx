import { useState } from 'react';
import { ScanView } from './features/scan/ScanView';
import { SettingsView } from './features/settings/SettingsView';

type View = 'results' | 'settings';

/** The panel shell: header, and a switch between the scan and settings views. */
export function App() {
  const [view, setView] = useState<View>('results');

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <span className="logo" aria-hidden="true">
            ◎
          </span>
          <span>WCAG Lens</span>
        </div>
        <button
          type="button"
          className="link-button"
          onClick={() => setView(view === 'settings' ? 'results' : 'settings')}
        >
          {view === 'settings' ? 'Back to results' : 'Settings'}
        </button>
      </header>

      {/* Kept mounted (not unmounted) so scan results survive a trip to Settings. */}
      <div hidden={view !== 'results'}>
        <ScanView />
      </div>
      {view === 'settings' && <SettingsView />}
    </div>
  );
}
