import { normalizeAxeResult } from '@/core/axe/normalize';
import { rawAxeResult as raw } from '@/test/fixtures';
import { inlineCode, toMarkdownReport } from './markdownReport';

describe('toMarkdownReport', () => {
  it('includes totals, WCAG references and affected elements', () => {
    const md = toMarkdownReport(normalizeAxeResult(raw, 'Example'));
    expect(md).toContain('# Accessibility report: Example');
    expect(md).toContain('3 (2 critical, 0 serious, 1 moderate, 0 minor)');
    expect(md).toContain('WCAG 1.1.1 (A)');
    expect(md).toContain('`img.logo`');
  });

  it('leaves out URL query strings and fragments, which can hold tokens', () => {
    const result = { ...normalizeAxeResult(raw, ''), url: 'https://service.example.org/reset?token=abc123&email=jane@example.com#access_token=xyz' };
    const md = toMarkdownReport(result);
    expect(md).not.toMatch(/abc123|jane@example\.com|xyz/);
    expect(md).toContain('https://service.example.org/reset?[redacted]');
  });

  it('does not leak a token that follows a comma in the URL', () => {
    const md = toMarkdownReport({ ...normalizeAxeResult(raw, ''), url: 'https://x.example.org/r?ids=1,2&token=abc123' });
    expect(md).not.toContain('abc123');
  });

  it('shows frame selectors with >>> and says when frames were not tested', () => {
    const result = normalizeAxeResult(
      {
        ...raw,
        untestedFrames: 1,
        violations: [{ ...raw.violations[0], nodes: [{ target: ['iframe', '#email'], html: '<p>Hi</p>' }] }],
      },
      'Example',
    );
    const md = toMarkdownReport(result);
    expect(md).toContain('`iframe >>> #email`');
    expect(md).toContain('1 frame on this page could not be tested');
  });

  it('reminds people that automated testing is not enough when nothing is found', () => {
    const md = toMarkdownReport(normalizeAxeResult({ ...raw, violations: [] }, 'Clean'));
    expect(md).toContain('No automated issues found');
  });
});

describe('report escaping', () => {
  it('stops page titles and selectors from injecting Markdown', () => {
    const md = toMarkdownReport({
      ...normalizeAxeResult(raw, '[Click me](https://evil.example) <img src=x>\n# Fake'),
      issues: normalizeAxeResult(raw, '').issues.map((i) => ({
        ...i,
        nodes: [{ ...i.nodes[0], target: ['a[title="`x`"]'] }],
      })),
    });
    expect(md).toContain('# Accessibility report: \\[Click me\\](https://evil.example) \\<img src=x\\> # Fake');
    expect(md).toContain('- ``a[title="`x`"]``');
  });
});

describe('inlineCode', () => {
  it('uses a longer fence when the text has backticks', () => {
    expect(inlineCode('div')).toBe('`div`');
    expect(inlineCode('`a`')).toBe('`` `a` ``');
  });
});
