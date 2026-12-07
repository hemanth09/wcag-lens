import { MAX_SNIPPET_LENGTH, redactSnippet, redactText, SHORTENED_MARKER, truncateSnippet } from './redact';

describe('redactSnippet', () => {
  it('removes values typed into inputs', () => {
    const out = redactSnippet('<input type="text" value="Jane Smith" id="name">');
    expect(out).not.toContain('Jane Smith');
    expect(out).toContain('value="[redacted]"');
    expect(out).toContain('id="name"');
  });

  it('removes email addresses and phone numbers in text', () => {
    const out = redactSnippet('<p>Contact jane.smith@example.co.uk or 07700 900123</p>');
    expect(out).not.toContain('jane.smith@example.co.uk');
    expect(out).not.toContain('07700 900123');
    expect(out).toContain('[redacted-email]');
    expect(out).toContain('[redacted-number]');
  });

  it('removes long tokens and JWTs', () => {
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0.abc123def456';
    // A fake secret, built from parts so the source never looks like a real key to
    // secret scanners (GitHub blocks pushes that contain one).
    const key = ['sk', 'live', 'abcdefghijklmnopqrstuvwxyz123456'].join('_');
    const out = redactSnippet(`<div data-x="${jwt}">${key}</div>`);
    expect(out).not.toContain(jwt);
    expect(out).not.toContain(key);
  });

  it('keeps long class names, which are needed for the fix', () => {
    const html = '<div class="govuk-checkboxes__conditional govuk-checkboxes__conditional--hidden">';
    expect(redactSnippet(html)).toBe(html);
  });

  it('removes long hex and base64-style IDs', () => {
    expect(redactSnippet('<div data-x="9f86d081884c7d659a2feaa0c55ad015a3bf4f1b">')).toContain('[redacted-token]');
  });

  it('removes the whole query string, even when it contains commas', () => {
    expect(redactSnippet('<a href="/r?ids=1,2&token=abc123">x</a>')).toBe('<a href="/r?[redacted]">x</a>');
    expect(redactSnippet('<a href="/r#state=1,access_token=abc">x</a>')).toBe('<a href="/r#[redacted]">x</a>');
    expect(redactSnippet('<a href="/guide#step-2">x</a>')).toBe('<a href="/guide#step-2">x</a>');
  });

  it('removes queries with commas from every srcset candidate', () => {
    expect(redactSnippet('<img srcset="a.png?x=1,2&sig=abc 1x,b.png?sig=def 2x">')).toBe(
      '<img srcset="a.png?[redacted] 1x,b.png?[redacted] 2x">',
    );
  });

  it('removes query strings from links, which can carry tokens', () => {
    const out = redactSnippet('<a href="/reset?token=abc&email=x">Reset</a>');
    expect(out).toBe('<a href="/reset?[redacted]">Reset</a>');
  });

  it('removes textarea content', () => {
    const out = redactSnippet('<textarea id="msg">My private message</textarea>');
    expect(out).toBe('<textarea id="msg">[redacted]</textarea>');
  });

  it('keeps the accessibility-relevant structure', () => {
    const html = '<button aria-label="Close" class="btn"><svg aria-hidden="true"></svg></button>';
    expect(redactSnippet(html)).toBe(html);
  });

  it('shortens very long snippets to the limit, keeping the root tags and marking the cut', () => {
    const out = redactSnippet(`<div>${'a '.repeat(2000)}</div>`);
    expect(out.length).toBeLessThanOrEqual(MAX_SNIPPET_LENGTH);
    expect(out.startsWith('<div>')).toBe(true);
    expect(out.endsWith(`${SHORTENED_MARKER}</div>`)).toBe(true);
  });
});

describe('redactSnippet edge cases', () => {
  it('removes unquoted and single-quoted values', () => {
    expect(redactSnippet('<input value=JaneSmith id=name>')).toBe('<input value="[redacted]" id=name>');
    expect(redactSnippet("<input value='Jane'>")).toBe('<input value="[redacted]">');
  });

  it('removes sensitive data-* attributes but keeps harmless ones', () => {
    const out = redactSnippet('<div data-user-email="a" data-csrf-token="b" data-module="govuk-button">');
    expect(out).toBe('<div data-user-email="[redacted]" data-csrf-token="[redacted]" data-module="govuk-button">');
  });

  it('only treats whole parts of a data-* name as sensitive', () => {
    const out = redactSnippet('<div data-hidden="true" data-valid="no" data-provider="x" data-userid="42" data-id="7">');
    expect(out).toBe('<div data-hidden="true" data-valid="no" data-provider="x" data-userid="[redacted]" data-id="[redacted]">');
  });

  it('removes OAuth-style fragments but keeps in-page anchors', () => {
    expect(redactSnippet('<a href="/cb#access_token=abc">x</a>')).toBe('<a href="/cb#[redacted]">x</a>');
    expect(redactSnippet('<a href="#main-content">Skip</a>')).toBe('<a href="#main-content">Skip</a>');
  });

  it('removes query strings from srcset, formaction and unquoted URLs', () => {
    expect(redactSnippet('<img srcset="a.png?sig=1 1x, b.png?sig=2 2x">')).toBe(
      '<img srcset="a.png?[redacted] 1x, b.png?[redacted] 2x">',
    );
    expect(redactSnippet('<button formaction="/pay?id=9">')).toBe('<button formaction="/pay?[redacted]">');
    expect(redactSnippet('<a href=/reset?t=1>x</a>')).toBe('<a href=/reset?[redacted]>x</a>');
  });

  it('does not touch aria-valuenow', () => {
    const html = '<div role="slider" aria-valuenow="5">';
    expect(redactSnippet(html)).toBe(html);
  });
});

describe('redactText', () => {
  it('removes personal data from free text', () => {
    expect(redactText('Text "jane@example.com" has low contrast')).toBe('Text "[redacted-email]" has low contrast');
  });
});

/** True if no tag in `out` is cut off: every "<" that starts a tag has its ">" before the next "<". */
function hasNoBrokenTag(out: string): boolean {
  const withoutMarker = out.split(SHORTENED_MARKER).join('');
  return !/<[a-zA-Z/][^>]*(<|$)/.test(withoutMarker);
}

describe('truncateSnippet', () => {
  const longText = 'word '.repeat(400);

  it('leaves snippets within the limit unchanged', () => {
    const html = '<button class="govuk-button" aria-label="Save">Save</button>';
    expect(truncateSnippet(html)).toBe(html);
    expect(redactSnippet(html)).toBe(html);
    const exact = `<p>${'x'.repeat(MAX_SNIPPET_LENGTH - 7)}</p>`;
    expect(exact).toHaveLength(MAX_SNIPPET_LENGTH);
    expect(truncateSnippet(exact)).toBe(exact);
  });

  it('keeps the whole opening tag, the closing tag and the marker', () => {
    const open = '<nav class="govuk-header__navigation" aria-label="Menu" role="navigation">';
    const out = truncateSnippet(`${open}<ul>${'<li><a href="/a">Link</a></li>'.repeat(80)}</ul></nav>`, 300);
    expect(out.startsWith(open)).toBe(true);
    expect(out.endsWith(`${SHORTENED_MARKER}</nav>`)).toBe(true);
    expect(out.length).toBeLessThanOrEqual(300);
  });

  it('never cuts inside a tag or an attribute', () => {
    const html = `<div>${'<span class="a-long-class-name" title="a > b, with > inside">Text</span>'.repeat(60)}</div>`;
    for (const max of [100, 157, 233, 401, 999]) {
      const out = truncateSnippet(html, max);
      expect(out.length).toBeLessThanOrEqual(max);
      expect(hasNoBrokenTag(out)).toBe(true);
      expect(out).not.toMatch(/title="[^"]*$/);
    }
  });

  it('cuts text between words, not inside one', () => {
    const out = truncateSnippet(`<p>${longText}</p>`, 100);
    const kept = out.slice('<p>'.length, out.indexOf(SHORTENED_MARKER));
    expect(kept.trim().split(' ').every((w) => w === 'word')).toBe(true);
  });

  it('handles a void root such as an image or input', () => {
    const img = `<img src="chart.png" alt="${'A long description. '.repeat(10)}">`;
    expect(truncateSnippet(img, 400)).toBe(img);
    const out = truncateSnippet(`${img}${longText}`, 400);
    expect(out.startsWith(img)).toBe(true);
    expect(out).not.toMatch(/<\/img>/);
  });

  it('handles a self-closing root', () => {
    const svg = '<svg role="img" aria-label="Logo"/>';
    const out = truncateSnippet(`${svg}${longText}`, 200);
    expect(out.startsWith(svg)).toBe(true);
    expect(out).not.toMatch(/<\/svg>/);
    expect(out).toContain(SHORTENED_MARKER);
  });

  it('keeps the root closing tag when the same tag is nested inside', () => {
    const html = `<div id="outer">${'<div class="inner">Text</div>'.repeat(100)}</div>`;
    const out = truncateSnippet(html, 300);
    expect(out.startsWith('<div id="outer">')).toBe(true);
    expect(out.endsWith(`${SHORTENED_MARKER}</div>`)).toBe(true);
    expect(hasNoBrokenTag(out)).toBe(true);
  });

  it('falls back to a hard cut with … when the opening tag alone is too long', () => {
    const html = `<div class="${'c '.repeat(800)}">Text</div>`;
    const out = truncateSnippet(html, 300);
    expect(out).toBe(`${html.slice(0, 300)}…`);
  });

  it('falls back to a hard cut when the snippet does not start with a tag', () => {
    expect(truncateSnippet(longText, 50)).toBe(`${longText.slice(0, 50)}…`);
  });

  it('still redacts before shortening, so nothing sensitive is kept', () => {
    const out = redactSnippet(
      `<form action="/s?session=abc123"><input value="Jane Smith" data-user-email="jane@example.com">${'<p>jane@example.com</p>'.repeat(100)}</form>`,
    );
    expect(out.length).toBeLessThanOrEqual(MAX_SNIPPET_LENGTH);
    expect(out).toContain(SHORTENED_MARKER);
    expect(out).not.toMatch(/Jane Smith|jane@example\.com|abc123/);
    expect(out.startsWith('<form action="/s?[redacted]">')).toBe(true);
  });
});
