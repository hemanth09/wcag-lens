import { useEffect, useId, useRef } from 'react';
import type { FixSuggestion, Issue, IssueNode } from '@/core/types';
import { FixView } from './FixView';
import { DOWNLOAD_QUESTION, useExplain } from './useExplain';
import { useHighlight } from './useHighlight';

function explainLabel(loading: boolean, progress: number | null, fix: FixSuggestion | null): string {
  if (loading) return progress !== null && progress < 1 ? `Downloading AI ${Math.round(progress * 100)}%` : 'Thinking…';
  if (!fix) return 'Explain & fix';
  return fix.canRetry ? 'Try AI again' : 'Ask again';
}

/** Asking again only makes sense for AI answers (or a failed AI attempt); built-in guidance never changes. */
function canAskAgain(fix: FixSuggestion | null): boolean {
  return !fix || fix.source !== 'library' || fix.canRetry === true;
}

/** One failing element: its HTML, "Show on page" and "Explain & fix". */
export function NodeRow({ issue, node, tabId }: { issue: Issue; node: IssueNode; tabId: number }) {
  const { fix, loading, progress, error, confirmDownload, retryIn, explain, cancel } = useExplain(issue, node);
  const { message: highlightMessage, highlight } = useHighlight(tabId, node.target);
  const fixRef = useRef<HTMLElement>(null);
  const downloadRef = useRef<HTMLButtonElement>(null);
  const explainRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const questionId = useId();
  const waitId = useId();
  const showExplain = canAskAgain(fix) && !confirmDownload;

  // The button the user just pressed often goes away (Explain becomes the download
  // question, Download becomes Cancel, Cancel goes when the answer comes). When
  // that leaves focus nowhere, move it to what is there now, so keyboard and
  // screen reader users are not sent back to the top of the panel (WCAG 2.4.3).
  const wasLoading = useRef(false);
  const lastFix = useRef(fix);
  useEffect(() => {
    const finished = wasLoading.current && !loading; // Answered, failed or cancelled.
    const newFix = fix !== null && fix !== lastFix.current;
    wasLoading.current = loading;
    lastFix.current = fix;
    const active = document.activeElement;
    if (active && active !== document.body) return;
    if (confirmDownload) downloadRef.current?.focus();
    else if (loading) cancelRef.current?.focus();
    // A new answer goes to the answer, so it is read next.
    else if (newFix || (fix && !showExplain)) fixRef.current?.focus();
    // Cancelled or failed: back to the button that asks again.
    else if (finished) explainRef.current?.focus();
  }, [confirmDownload, loading, fix, showExplain]);

  return (
    <div className="node">
      <pre className="snippet">
        <code>{node.html}</code>
      </pre>
      <div className="node-actions">
        <button type="button" className="secondary small-btn" onClick={highlight}>
          Show on page
        </button>
        {showExplain && (
          <button
            ref={explainRef}
            type="button"
            className="primary small-btn"
            onClick={() => explain(fix?.canRetry ? 'retry' : 'ask')}
            disabled={loading}
            aria-busy={loading}
            // While Claude's retry-after wait runs, aria-disabled (not disabled)
            // keeps keyboard focus on the button; useExplain ignores the click.
            aria-disabled={retryIn > 0 || undefined}
            // The countdown is a description, not a live region, so it is not read out every second.
            aria-describedby={retryIn > 0 ? waitId : undefined}
          >
            {explainLabel(loading, progress, fix)}
          </button>
        )}
        {loading && (
          <button ref={cancelRef} type="button" className="secondary small-btn" onClick={cancel}>
            Cancel
          </button>
        )}
      </div>
      {retryIn > 0 && showExplain && (
        <p id={waitId} className="small">
          Claude asked WCAG Lens to wait. You can ask again in {retryIn} {retryIn === 1 ? 'second' : 'seconds'}.
        </p>
      )}
      {confirmDownload && (
        <div className="download-question" role="group" aria-labelledby={questionId}>
          <p id={questionId}>{DOWNLOAD_QUESTION}</p>
          <div className="node-actions">
            <button
              ref={downloadRef}
              type="button"
              className="primary small-btn"
              onClick={() => explain('download')}
            >
              Download and explain
            </button>
            <button type="button" className="secondary small-btn" onClick={() => explain('built-in')}>
              Use built-in guidance
            </button>
          </div>
        </div>
      )}
      {highlightMessage && <p className="small">{highlightMessage}</p>}
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      {fix && <FixView fix={fix} ref={fixRef} />}
    </div>
  );
}
