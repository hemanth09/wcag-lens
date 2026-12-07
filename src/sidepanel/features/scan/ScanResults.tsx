import { useEffect, useRef, useState } from 'react';
import { countByImpact, filterByImpact, totalIssues, type ImpactFilter } from '@/core/axe/normalize';
import { untestedFramesText } from '@/core/report/markdownReport';
import { ImpactFilters } from './ImpactFilters';
import { IssueCard } from './issue/IssueCard';
import type { CompletedScan } from './useScan';

export function ScanResults({ scan }: { scan: CompletedScan }) {
  const { result, tabId } = scan;
  const [filter, setFilter] = useState<ImpactFilter>('all');
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Each new scan mounts a fresh copy of this component (see the key in ScanView),
  // so the filter resets and focus moves to the results (WCAG 2.4.3).
  useEffect(() => headingRef.current?.focus(), []);

  const counts = countByImpact(result.issues);
  const total = totalIssues(result.issues);
  const shown = new Set(filterByImpact(result.issues, filter));

  return (
    <section aria-labelledby="results-heading">
      <h1 id="results-heading" ref={headingRef} tabIndex={-1} className="results-heading">
        {total === 0 ? 'No automated issues found' : `${total} ${total === 1 ? 'issue' : 'issues'} found`}
      </h1>
      <p className="page-title" title={result.url}>
        {result.title || result.url}
      </p>

      {result.untestedFrames > 0 && <p className="small">{untestedFramesText(result.untestedFrames)}</p>}

      {total > 0 && <ImpactFilters counts={counts} value={filter} onChange={setFilter} />}

      <ul className="issue-list">
        {/* Filtered-out issues are hidden, not removed, so their fixes (and any AI
            request in progress) survive a change of filter. */}
        {result.issues.map((issue) => (
          <li key={issue.ruleId} hidden={!shown.has(issue)}>
            <IssueCard issue={issue} tabId={tabId} />
          </li>
        ))}
      </ul>

      <p className="small footnote">
        Automated tools find only some WCAG failures. Always test with a keyboard and a screen reader too.
      </p>
    </section>
  );
}
