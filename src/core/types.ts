export type Impact = 'critical' | 'serious' | 'moderate' | 'minor';

/** One element that fails a rule. */
export interface IssueNode {
  /** CSS selector path from axe (may include iframe/shadow hops). */
  target: string[];
  /** The failing element's outer HTML, as reported by axe (already truncated by axe). */
  html: string;
  /** axe's own explanation of why this node fails. */
  failureSummary: string;
}

/** A failing rule and all the elements that fail it. */
export interface Issue {
  ruleId: string;
  impact: Impact;
  help: string;
  description: string;
  helpUrl: string;
  /** WCAG success criteria, e.g. ["1.1.1"]. */
  wcag: string[];
  /** WCAG level, e.g. "A" or "AA", when axe reports one. */
  level?: string;
  nodes: IssueNode[];
}

export interface ScanResult {
  url: string;
  title: string;
  scannedAt: string;
  issues: Issue[];
  /** Frames axe could not get into (e.g. no access), so issues inside them are not listed. */
  untestedFrames: number;
}

export type TargetStack = 'html' | 'react' | 'nunjucks' | 'govuk';
export type AiMode = 'auto' | 'on-device' | 'claude' | 'off';

export interface Settings {
  aiMode: AiMode;
  stack: TargetStack;
  claudeApiKey: string;
  claudeModel: string;
}

export interface FixSuggestion {
  /** Where the suggestion came from, shown to the user for transparency. */
  source: 'library' | 'on-device' | 'claude';
  explanation: string;
  whoIsAffected?: string;
  fixedCode?: string;
  /** Shown above the fix, e.g. why the AI could not answer and built-in guidance is shown instead. */
  notice?: string;
  /** True when an AI was asked but failed, so asking again may work. */
  canRetry?: boolean;
  /** Seconds to wait before asking the AI again (from Claude's rate limit). */
  retryAfterSeconds?: number;
}
