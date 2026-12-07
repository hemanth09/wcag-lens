import { useId, useState } from 'react';
import { getFixEntry } from '@/core/guidance/fixLibrary';
import type { Issue } from '@/core/types';
import { NodeRow } from './NodeRow';

const MAX_NODES = 5;

/** One failing rule, as an accordion listing the elements that fail it. */
export function IssueCard({ issue, tabId }: { issue: Issue; tabId: number }) {
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const panelId = useId();
  const entry = getFixEntry(issue.ruleId);
  const nodes = showAll ? issue.nodes : issue.nodes.slice(0, MAX_NODES);

  return (
    <article className={`issue ${issue.impact}`}>
      <h2 className="issue-title">
        <button type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}>
          <span className={`impact-badge ${issue.impact}`}>{issue.impact}</span>
          <span className="issue-help">{issue.help}</span>
          {/* aria-label is not allowed on a plain span, so give screen readers real text. */}
          <span className="issue-count">
            <span aria-hidden="true">{issue.nodes.length}</span>
            <span className="visually-hidden">
              {issue.nodes.length} {issue.nodes.length === 1 ? 'element' : 'elements'}
            </span>
          </span>
        </button>
      </h2>

      <div id={panelId} hidden={!open} className="issue-body">
        <p className="meta">
          <code>{issue.ruleId}</code>
          {issue.wcag.length > 0 && (
            <>
              {' · '}WCAG {issue.wcag.join(', ')}
              {issue.level && ` (${issue.level})`}
            </>
          )}
        </p>
        <p>{issue.description}.</p>
        {entry && (
          <p>
            <strong>Who this affects:</strong> {entry.whoIsAffected}
          </p>
        )}
        <p>
          <a href={issue.helpUrl} target="_blank" rel="noreferrer">
            Read the full rule guidance<span className="visually-hidden"> (opens in a new tab)</span>
          </a>
        </p>

        <h3 className="nodes-heading">Affected elements</h3>
        <ol className="nodes">
          {nodes.map((node, index) => (
            <li key={`${node.target.join('|')}-${index}`}>
              <NodeRow issue={issue} node={node} tabId={tabId} />
            </li>
          ))}
        </ol>
        {issue.nodes.length > MAX_NODES && (
          <button type="button" className="link-button" onClick={() => setShowAll(!showAll)}>
            {showAll ? 'Show fewer' : `Show all ${issue.nodes.length} elements`}
          </button>
        )}
      </div>
    </article>
  );
}
