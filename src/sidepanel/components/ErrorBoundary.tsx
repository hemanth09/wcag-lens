import { Component, type ErrorInfo, type ReactNode } from 'react';

/**
 * Last line of defence: if rendering throws, show a plain message with a way
 * to recover instead of an empty side panel.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    // Logged locally only. WCAG Lens has no telemetry.
    console.error(error, info.componentStack);
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="app">
        <div className="notice error" role="alert">
          <h1>Something went wrong</h1>
          <p>WCAG Lens hit an unexpected problem. Reload the panel to try again.</p>
          <button type="button" className="primary" onClick={() => window.location.reload()}>
            Reload panel
          </button>
        </div>
      </main>
    );
  }
}
