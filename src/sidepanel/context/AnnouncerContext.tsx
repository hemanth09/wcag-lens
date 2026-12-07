import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

type Announce = (message: string) => void;

const AnnouncerContext = createContext<Announce | null>(null);

/**
 * Owns the panel's single polite live region (role="status"), so any component
 * can tell screen reader users what just happened without adding its own.
 */
export function AnnouncerProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('');

  const announce = useCallback<Announce>((next) => {
    // Clear first so the same message is announced again if it repeats.
    setMessage('');
    requestAnimationFrame(() => setMessage(next));
  }, []);

  const value = useMemo(() => announce, [announce]);

  return (
    <AnnouncerContext.Provider value={value}>
      <p className="visually-hidden" role="status" aria-live="polite">
        {message}
      </p>
      {children}
    </AnnouncerContext.Provider>
  );
}

export function useAnnounce(): Announce {
  const announce = useContext(AnnouncerContext);
  if (!announce) throw new Error('useAnnounce must be used inside <AnnouncerProvider>.');
  return announce;
}
