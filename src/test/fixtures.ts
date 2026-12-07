/** Shared test data. Only imported by *.test.ts files, so it never ships. */
import type { RawAxeResult } from '@/core/axe/normalize';
import type { Issue } from '@/core/types';

export const labelIssue: Issue = {
  ruleId: 'label',
  impact: 'critical',
  help: 'Form elements must have labels',
  description: 'Ensure every form element has a label',
  helpUrl: 'https://dequeuniversity.com/rules/axe/4.14/label',
  wcag: ['4.1.2'],
  level: 'A',
  nodes: [
    {
      target: ['#email'],
      html: '<input id="email" value="jane@example.com" placeholder="Email">',
      failureSummary: 'Form element does not have an implicit or explicit label',
    },
  ],
};

export const rawAxeResult: RawAxeResult = {
  url: 'https://example.com/',
  timestamp: '2026-12-04T10:00:00.000Z',
  untestedFrames: 0,
  violations: [
    {
      id: 'region',
      impact: 'moderate',
      help: 'All page content should be contained by landmarks',
      description: 'Ensure all page content is contained by landmarks',
      helpUrl: 'https://dequeuniversity.com/rules/axe/4.14/region',
      tags: ['cat.keyboard', 'best-practice'],
      nodes: [{ target: ['p'], html: '<p>Hi</p>', failureSummary: 'Fix this' }],
    },
    {
      id: 'image-alt',
      impact: 'critical',
      help: 'Images must have alternative text',
      description: 'Ensure <img> elements have alternative text',
      helpUrl: 'https://dequeuniversity.com/rules/axe/4.14/image-alt',
      tags: ['cat.text-alternatives', 'wcag2a', 'wcag111'],
      nodes: [
        { target: ['img.logo'], html: '<img class="logo" src="a.png">', failureSummary: 'No alt' },
        { target: [['iframe', 'img']], html: '<img src="b.png">' },
      ],
    },
  ],
};
