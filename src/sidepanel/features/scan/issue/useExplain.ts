import { useCallback, useEffect, useRef, useState } from 'react';
import { explainIssue, needsModelDownload } from '@/ai/explain';
import type { FixSuggestion, Issue, IssueNode } from '@/core/types';
import { requestClaudeAccess } from '@/platform/permissions';
import { useAnnounce } from '../../../context/AnnouncerContext';
import { useClaudeWait } from '../../../context/ClaudeWaitContext';
import { useSettings } from '../../../context/SettingsContext';

/**
 * How to answer this click:
 * - 'ask': the normal "Explain & fix". If on-device AI would first need to
 *   download its model, ask the user (it is large), unless they already said no.
 * - 'retry': "Try AI again". Like 'ask', but asks again even after a no.
 * - 'download': the user agreed to the download.
 * - 'built-in': the user chose the built-in guidance instead.
 */
export type ExplainChoice = 'ask' | 'retry' | 'download' | 'built-in';

export const DECLINED_NOTICE =
  'You chose the built-in guidance instead of downloading on-device AI. Choose "Try AI again" to download it.';

/**
 * Whether the user said no to the model download in this panel. Shared by every
 * element, so a user who said no is not asked again on each one. Cleared when
 * they agree to the download, and reset when the panel is closed.
 */
let declinedDownload = false;

/** For tests: forget the user's answer to the download question. */
export function resetDownloadChoice(): void {
  declinedDownload = false;
}

export const DOWNLOAD_QUESTION =
  "Chrome's on-device AI model is not on this device yet. Downloading it can take a while and needs about 22 GB of free disk space. Chrome keeps it for next time.";

/**
 * Asks the chosen engine to explain and fix one failing element.
 * Only ever runs from a click (R9), can be cancelled, and cancels itself if the row goes away.
 */
export function useExplain(issue: Issue, node: IssueNode) {
  const { settings } = useSettings();
  const announce = useAnnounce();
  const [fix, setFix] = useState<FixSuggestion | null>(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [confirmDownload, setConfirmDownload] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  // Claude's retry-after wait is shared by every element (the limit is per key).
  // It only applies in Claude mode; nothing is sent when it ends (R9).
  const claudeWait = useClaudeWait();
  const inClaudeMode = settings.aiMode === 'claude';
  /** Seconds until the AI may be asked again after a rate limit; 0 when it may. */
  const retryIn = inClaudeMode ? claudeWait.secondsLeft : 0;

  useEffect(() => () => abortRef.current?.abort(), []);

  const explain = useCallback(
    async (choice: ExplainChoice = 'ask') => {
      // Inside Claude's retry-after wait (shared by the whole panel): the button is
      // only aria-disabled, so focus stays on it, and the click is ignored here.
      if (choice !== 'built-in' && inClaudeMode && claudeWait.isWaiting()) return;
      // Claude mode asks for access to api.anthropic.com here, from the click that
      // needs it, before any await (Chrome needs the user gesture). Once granted,
      // this resolves at once with no prompt.
      const claudeAccess =
        choice !== 'built-in' && settings.aiMode === 'claude' && settings.claudeApiKey
          ? requestClaudeAccess().catch(() => false)
          : undefined;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);
      setError('');
      setConfirmDownload(false);
      try {
        if (choice === 'download') declinedDownload = false;
        if (choice === 'built-in') declinedDownload = true;
        let useBuiltIn = choice === 'built-in';
        if ((choice === 'ask' || choice === 'retry') && (await needsModelDownload(settings))) {
          if (controller.signal.aborted) return;
          if (choice === 'retry' || !declinedDownload) {
            setConfirmDownload(true);
            announce(`${DOWNLOAD_QUESTION} Download it now?`);
            return;
          }
          useBuiltIn = true; // They already said no in this panel.
        }
        const result = await explainIssue(issue, node, useBuiltIn ? { ...settings, aiMode: 'off' } : settings, {
          signal: controller.signal,
          onProgress: setProgress,
          claudeAllowed: claudeAccess ? await claudeAccess : undefined,
        });
        // Built-in guidance chosen over the download can still be swapped for AI later.
        const suggestion = useBuiltIn ? { ...result, notice: DECLINED_NOTICE, canRetry: true } : result;
        if (!controller.signal.aborted) {
          setFix(suggestion);
          if (suggestion.retryAfterSeconds) claudeWait.startWait(suggestion.retryAfterSeconds);
          // Say that it arrived, and why it is built-in guidance if the AI could not answer.
          announce(suggestion.notice ? `Suggested fix ready. ${suggestion.notice}` : 'Suggested fix ready.');
        }
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Could not get a suggestion.');
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          setLoading(false);
          setProgress(null);
        }
      }
    },
    [announce, claudeWait, inClaudeMode, issue, node, settings],
  );

  /** Stops waiting for an answer. Chrome may still finish a model download in the background. */
  const cancel = useCallback(() => {
    abortRef.current?.abort();
    announce('Cancelled.');
  }, [announce]);

  return { fix, loading, progress, error, confirmDownload, retryIn, explain, cancel };
}
