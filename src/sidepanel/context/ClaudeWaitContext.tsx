import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAnnounce } from './AnnouncerContext';
import { useSettings } from './SettingsContext';

interface ClaudeWaitValue {
  /** Seconds left before Claude may be asked again; 0 when it may. */
  secondsLeft: number;
  /** True while waiting. Reads the latest value, so it is safe inside click handlers. */
  isWaiting: () => boolean;
  /** Starts (or extends) the wait after Claude sent a 429 with retry-after. */
  startWait: (seconds: number) => void;
}

const ClaudeWaitContext = createContext<ClaudeWaitValue | null>(null);

/**
 * Claude's rate limit applies to the user's whole API key, not to one element, so
 * the wait it asks for is kept here, once for the panel. Every "Explain & fix" in
 * Claude mode waits until it ends. Nothing is sent when it ends (R9): the user is
 * told they can try again and must click.
 */
export function ClaudeWaitProvider({ children }: { children: ReactNode }) {
  const announce = useAnnounce();
  const { settings } = useSettings();
  // Read when the wait ends, so a mode change during the wait is respected.
  const inClaudeMode = useRef(settings.aiMode === 'claude');
  useEffect(() => {
    inClaudeMode.current = settings.aiMode === 'claude';
  }, [settings.aiMode]);
  const [until, setUntil] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const untilRef = useRef<number | null>(null);

  useEffect(() => {
    if (until === null) return;
    const timer = window.setInterval(() => {
      const left = Math.ceil((until - Date.now()) / 1000);
      if (left > 0) {
        setSecondsLeft(left);
        return;
      }
      window.clearInterval(timer);
      untilRef.current = null;
      setUntil(null);
      setSecondsLeft(0);
      // Only relevant in Claude mode: in other modes nothing was waiting.
      if (inClaudeMode.current) announce('You can try AI again now.');
    }, 1000);
    return () => window.clearInterval(timer);
  }, [until, announce]);

  const startWait = useCallback((seconds: number) => {
    const next = Date.now() + seconds * 1000;
    // Never shorten a wait that is already running.
    if (untilRef.current !== null && untilRef.current >= next) return;
    untilRef.current = next;
    setUntil(next);
    setSecondsLeft(seconds);
  }, []);

  const isWaiting = useCallback(() => untilRef.current !== null && Date.now() < untilRef.current, []);

  const value = useMemo(() => ({ secondsLeft, isWaiting, startWait }), [secondsLeft, isWaiting, startWait]);
  return <ClaudeWaitContext.Provider value={value}>{children}</ClaudeWaitContext.Provider>;
}

export function useClaudeWait(): ClaudeWaitValue {
  const value = useContext(ClaudeWaitContext);
  if (!value) throw new Error('useClaudeWait must be used inside <ClaudeWaitProvider>.');
  return value;
}
