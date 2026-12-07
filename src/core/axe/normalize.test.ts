import { rawAxeResult as raw } from '@/test/fixtures';
import { countByImpact, filterByImpact, normalizeAxeResult, parseWcagTags, totalIssues } from './normalize';

describe('parseWcagTags', () => {
  it('converts success criterion tags and finds the level', () => {
    expect(parseWcagTags(['wcag2aa', 'wcag143'])).toEqual({ wcag: ['1.4.3'], level: 'AA' });
    expect(parseWcagTags(['wcag21a', 'wcag1410'])).toEqual({ wcag: ['1.4.10'], level: 'A' });
    expect(parseWcagTags(['best-practice'])).toEqual({ wcag: [], level: undefined });
  });
});

describe('normalizeAxeResult', () => {
  const result = normalizeAxeResult(raw, 'Example');

  it('sorts issues by impact, most severe first', () => {
    expect(result.issues.map((i) => i.ruleId)).toEqual(['image-alt', 'region']);
  });

  it('flattens iframe targets and fills missing summaries', () => {
    const node = result.issues[0].nodes[1];
    expect(node.target).toEqual(['iframe >>> img']);
    expect(node.failureSummary).toBe('');
  });

  it('counts elements by impact', () => {
    expect(countByImpact(result.issues)).toEqual({ critical: 2, serious: 0, moderate: 1, minor: 0 });
  });
});

describe('totalIssues and filterByImpact', () => {
  const { issues } = normalizeAxeResult(raw, 'Example');

  it('counts every failing element', () => {
    expect(totalIssues(issues)).toBe(3);
  });

  it('filters by impact', () => {
    expect(filterByImpact(issues, 'all')).toHaveLength(2);
    expect(filterByImpact(issues, 'moderate').map((i) => i.ruleId)).toEqual(['region']);
  });
});

describe('untested frames', () => {
  it('passes on how many frames axe could not get into', () => {
    expect(normalizeAxeResult({ ...raw, untestedFrames: 2 }, '').untestedFrames).toBe(2);
  });
});
