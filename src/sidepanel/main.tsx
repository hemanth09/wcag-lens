import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AnnouncerProvider } from './context/AnnouncerContext';
import { ClaudeWaitProvider } from './context/ClaudeWaitContext';
import { SettingsProvider } from './context/SettingsContext';
import './styles/global.css';

const container = document.getElementById('root');
if (!container) throw new Error('Missing #root element in sidepanel.html');

createRoot(container).render(
  <StrictMode>
    <ErrorBoundary>
      <AnnouncerProvider>
        <SettingsProvider>
          <ClaudeWaitProvider>
            <App />
          </ClaudeWaitProvider>
        </SettingsProvider>
      </AnnouncerProvider>
    </ErrorBoundary>
  </StrictMode>,
);
