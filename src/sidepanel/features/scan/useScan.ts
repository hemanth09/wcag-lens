import { useCallback, useEffect, useRef, useState } from 'react';
import { totalIssues } from '@/core/axe/normalize';
import { untestedFramesText } from '@/core/report/markdownReport';
import { NoTabAccessError, PermissionNeededError } from '@/core/scan/access';
import type { ScanResult } from '@/core/types';
import { requestAllSitesAccess, requestSiteAccess } from '@/platform/permissions';
import { scanTab } from '@/platform/scanner';
import { getActiveTab, onActiveTabChange } from '@/platform/tabs';
import { useAnnounce } from '../../context/AnnouncerContext';

export type ScanStatus =
  | { kind: 'idle' }
  | { kind: 'scanning' }
  | { kind: 'needs-permission'; url: string }
  | { kind: 'no-access' }
  | { kind: 'error'; message: string }
  | { kind: 'done' };

/** A finished scan and the tab it belongs to. */
export interface CompletedScan {
  tabId: number;
  result: ScanResult;
}

/** The scan state machine: run, ask for access, and reset when the tab changes. */
export function useScan() {
  const announce = useAnnounce();
  const [status, setStatus] = useState<ScanStatus>({ kind: 'idle' });
  const [scan, setScan] = useState<CompletedScan | null>(null);
  // Bumped when the tab changes or a new scan starts, so a slow scan that
  // finishes after the user has moved on never shows results for the wrong page.
  const generation = useRef(0);

  // Results and access belong to one tab. When the user switches tabs or the
  // page navigates, clear old results so they never describe the wrong page.
  useEffect(
    () =>
      onActiveTabChange(() => {
        generation.current += 1;
        setScan(null);
        setStatus({ kind: 'idle' });
      }),
    [],
  );

  const runScan = useCallback(async () => {
    const current = ++generation.current;
    setStatus({ kind: 'scanning' });
    announce('Scanning page…');
    try {
      const tab = await getActiveTab();
      const result = await scanTab(tab);
      if (current !== generation.current) return; // The user moved on.
      setScan({ tabId: tab.id, result });
      setStatus({ kind: 'done' });
      const total = totalIssues(result.issues);
      const found =
        total === 0 ? 'Scan complete. No issues found.' : `Scan complete. ${total} ${total === 1 ? 'issue' : 'issues'} found.`;
      // Say what was not tested too, so "No issues found" is never taken as the whole story.
      announce(result.untestedFrames > 0 ? `${found} ${untestedFramesText(result.untestedFrames)}` : found);
    } catch (err) {
      if (current !== generation.current) return;
      // Never show old results beside a new error: it would be unclear which is current.
      setScan(null);
      if (err instanceof NoTabAccessError) {
        setStatus({ kind: 'no-access' });
        announce('WCAG Lens needs access to this tab before it can scan.');
      } else if (err instanceof PermissionNeededError) {
        setStatus({ kind: 'needs-permission', url: err.origin });
        announce('Permission needed to scan this site.');
      } else {
        const message = err instanceof Error ? err.message : 'Something went wrong.';
        setStatus({ kind: 'error', message });
        announce(message);
      }
    }
  }, [announce]);

  /** Must be called straight from a click: Chrome needs the user gesture. */
  const grantSiteAndScan = useCallback(
    async (url: string) => {
      const granted = await requestSiteAccess(url).catch(() => false);
      if (granted) {
        await runScan();
        return;
      }
      const message = 'Access was not granted, so this site cannot be scanned.';
      setStatus({ kind: 'error', message });
      announce(message);
    },
    [announce, runScan],
  );

  /** Must be called straight from a click: Chrome needs the user gesture. */
  const grantAllSitesAndScan = useCallback(async () => {
    const granted = await requestAllSitesAccess().catch(() => false);
    if (granted) {
      await runScan();
      return;
    }
    setStatus({ kind: 'no-access' });
    announce('Access to all sites was not granted. Nothing was scanned.');
  }, [announce, runScan]);

  return { status, scan, runScan, grantSiteAndScan, grantAllSitesAndScan };
}
