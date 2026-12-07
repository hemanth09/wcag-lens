import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DEFAULT_SETTINGS } from '@/core/settings/settings';
import type { Settings } from '@/core/types';
import { loadSettings, saveSettings } from '@/platform/storage';
import { useAnnounce } from './AnnouncerContext';

interface SettingsContextValue {
  settings: Settings;
  /**
   * Merges a change into the latest settings and saves it on this device.
   * Resolves true once saved, or false if it could not be (the change still
   * applies until the panel closes).
   */
  updateSettings: (change: Partial<Settings>) => Promise<boolean>;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

type LoadState = 'loading' | 'loaded' | 'failed';

export function SettingsProvider({ children }: { children: ReactNode }) {
  const announce = useAnnounce();
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  // The latest settings, so a change made after an async action (such as testing
  // a key) builds on what is current, not on what was current when it started.
  const latest = useRef(settings);
  // Until stored settings have loaded, `latest` holds defaults. Saving then would
  // overwrite what is stored (including the API key), so changes wait here instead.
  const loadState = useRef<LoadState>('loading');
  const pending = useRef<Partial<Settings>>({});
  // Callers waiting to hear whether their queued change was saved.
  const waiting = useRef<((saved: boolean) => void)[]>([]);

  const save = useCallback(
    (next: Settings): Promise<boolean> =>
      saveSettings(next).then(
        () => true,
        (err: unknown) => {
          console.error(err);
          announce('Your settings could not be saved. Try again.');
          return false;
        },
      ),
    [announce],
  );

  // Tells everyone who queued a change before loading finished whether it was saved.
  const settle = useCallback(async (saved: Promise<boolean> | boolean) => {
    const callers = waiting.current;
    waiting.current = [];
    const ok = await saved;
    for (const resolve of callers) resolve(ok);
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const stored = await loadSettings();
        if (!active) return;
        const hasPending = Object.keys(pending.current).length > 0;
        const merged = { ...stored, ...pending.current };
        pending.current = {};
        loadState.current = 'loaded';
        latest.current = merged;
        setSettings(merged);
        void settle(hasPending ? save(merged) : true);
      } catch (err) {
        if (!active) return;
        console.error(err);
        // Never save over storage we could not read: it may hold the user's key.
        loadState.current = 'failed';
        void settle(false);
        announce('Your saved settings could not be loaded. Changes will only last until you close the panel.');
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [announce, save, settle]);

  const updateSettings = useCallback(
    (change: Partial<Settings>) => {
      const next = { ...latest.current, ...change };
      latest.current = next;
      setSettings(next);
      if (loadState.current === 'loaded') return save(next);
      if (loadState.current === 'failed') return Promise.resolve(false);
      pending.current = { ...pending.current, ...change };
      return new Promise<boolean>((resolve) => waiting.current.push(resolve));
    },
    [save],
  );

  const value = useMemo(() => ({ settings, updateSettings }), [settings, updateSettings]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const value = useContext(SettingsContext);
  if (!value) throw new Error('useSettings must be used inside <SettingsProvider>.');
  return value;
}
