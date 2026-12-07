import type { Impact, Issue, ScanResult } from '../types';

/** axe's results as cut down in the page by runAxeInPage (src/platform/pageScripts.ts). */
export interface RawAxeResult {
  url: string;
  timestamp: string;
  violations: RawAxeRule[];
  /** Frames axe could not get into, so it could not test their content. */
  untestedFrames: number;
}

interface RawAxeRule {
  id: string;
  impact?: string | null;
  help: string;
  description: string;
  helpUrl: string;
  tags: string[];
  nodes: { target: unknown[]; html: string; failureSummary?: string }[];
}

const IMPACT_ORDER: Record<Impact, number> = { critical: 0, serious: 1, moderate: 2, minor: 3 };

/** Turns axe tags like "wcag143" into "1.4.3", and finds the highest level tag. */
export function parseWcagTags(tags: string[]): { wcag: string[]; level?: string } {
  const wcag: string[] = [];
  let level: string | undefined;
  for (const tag of tags) {
    const sc = /^wcag(\d)(\d)(\d+)$/.exec(tag);
    if (sc) wcag.push(`${sc[1]}.${sc[2]}.${sc[3]}`);
    const lv = /^wcag\d*(a{1,3})$/.exec(tag);
    if (lv) {
      const candidate = lv[1].toUpperCase();
      if (!level || candidate.length > level.length) level = candidate;
    }
  }
  return { wcag, level };
}

function toImpact(value: string | null | undefined): Impact {
  return value === 'critical' || value === 'serious' || value === 'moderate' || value === 'minor'
    ? value
    : 'minor';
}

export function normalizeAxeResult(raw: RawAxeResult, title: string): ScanResult {
  const issues: Issue[] = raw.violations.map((v) => {
    const { wcag, level } = parseWcagTags(v.tags);
    return {
      ruleId: v.id,
      impact: toImpact(v.impact),
      help: v.help,
      description: v.description,
      helpUrl: v.helpUrl,
      wcag,
      level,
      nodes: v.nodes.map((n) => ({
        target: n.target.map((t) => (Array.isArray(t) ? t.join(' >>> ') : String(t))),
        html: n.html,
        failureSummary: n.failureSummary ?? '',
      })),
    };
  });

  issues.sort(
    (a, b) => IMPACT_ORDER[a.impact] - IMPACT_ORDER[b.impact] || b.nodes.length - a.nodes.length,
  );

  return {
    url: raw.url,
    title,
    scannedAt: raw.timestamp,
    issues,
    untestedFrames: raw.untestedFrames,
  };
}

export function countByImpact(issues: Issue[]): Record<Impact, number> {
  const counts: Record<Impact, number> = { critical: 0, serious: 0, moderate: 0, minor: 0 };
  for (const issue of issues) counts[issue.impact] += issue.nodes.length;
  return counts;
}

/** Most severe first. */
export const IMPACTS: readonly Impact[] = ['critical', 'serious', 'moderate', 'minor'];

/** Total failing elements across all rules. */
export function totalIssues(issues: readonly Issue[]): number {
  return issues.reduce((sum, issue) => sum + issue.nodes.length, 0);
}

export type ImpactFilter = Impact | 'all';

export function filterByImpact(issues: Issue[], filter: ImpactFilter): Issue[] {
  return filter === 'all' ? issues : issues.filter((issue) => issue.impact === filter);
}
