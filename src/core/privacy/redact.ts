/**
 * Cleans an HTML snippet before it is given to any AI model.
 *
 * Even the on-device model gets redacted input, so behaviour is identical
 * whichever AI mode is chosen. Goals:
 *  - never send what a user typed into a form
 *  - never send emails, phone numbers, long tokens or IDs that look secret
 *  - keep the structure (tags, roles, aria-*, labels) the model needs to suggest a fix
 */

export const MAX_SNIPPET_LENGTH = 1200;

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
// UK and international style phone numbers with 10+ digits.
const PHONE = /\+?\d[\d\s().-]{8,}\d/g;
// Long opaque strings: API keys, JWTs, session IDs, hashes. A secret mixes letters
// and digits, which keeps long class names such as
// govuk-checkboxes__conditional--hidden (letters only) intact for the fix.
const TOKEN = /\b(?:(?=[A-Za-z0-9_-]*\d)(?=[A-Za-z0-9_-]*[A-Za-z])[A-Za-z0-9_-]{32,}|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)\b/g;
// An attribute value in any of HTML's three forms: "double", 'single' or unquoted.
// Browsers accept "=" inside unquoted values (e.g. href=/a?b=c), so we do too.
const ATTR_VALUE = String.raw`(?:"[^"]*"|'[^']*'|[^\s"'<>\x60]+)`;
// A data-* attribute is sensitive when one hyphen-separated part of its name is a
// sensitive word (data-user-id, data-csrf-token, data-userid), not when the word is
// only inside another one (data-hidden, data-valid, data-provider stay).
const SENSITIVE_PART = String.raw`(?:api|auth|csrf|user|session|account)?(?:token|key|secret|session|user|email|phone|name|id|auth|csrf|password|account)`;
const SENSITIVE_DATA_ATTR = String.raw`data-(?:\w+-)*${SENSITIVE_PART}(?:-[\w-]*)?`;
// value="..." on inputs, plus attributes that commonly carry secrets, personal data or tracking.
const SENSITIVE_ATTR = new RegExp(
  String.raw`(\s)(value|nonce|integrity|${SENSITIVE_DATA_ATTR})\s*=\s*${ATTR_VALUE}`,
  'gi',
);
// Query strings and fragments on URLs can hold tokens or personal data,
// e.g. password-reset links or OAuth redirects (#access_token=…).
const URL_ATTR = new RegExp(
  String.raw`(\s(?:href|src|action|formaction|poster|data|cite|background|data-src|data-href)\s*=\s*)(${ATTR_VALUE})`,
  'gi',
);
const SRCSET_ATTR = new RegExp(String.raw`(\s(?:srcset|data-srcset)\s*=\s*)(${ATTR_VALUE})`, 'gi');

/**
 * Removes a URL's whole query string, and its fragment when that carries data
 * (e.g. #access_token=…). Commas are part of a URL, so they never end the query.
 */
export function stripUrlSecrets(url: string): string {
  const hashAt = url.indexOf('#');
  const base = hashAt === -1 ? url : url.slice(0, hashAt);
  const hash = hashAt === -1 ? '' : url.slice(hashAt);
  return base.replace(/\?[\s\S]*$/, '?[redacted]') + (hash.includes('=') ? '#[redacted]' : hash);
}

/**
 * srcset holds several URLs, each followed by an optional descriptor and separated
 * by commas. A query runs to the next whitespace, or to a comma just before
 * whitespace or the end, so commas inside a URL never cut it short. If that is
 * ambiguous (no spaces at all) more is removed, never less.
 */
function stripSrcsetSecrets(srcset: string): string {
  return srcset.replace(/\?\S*?(?=,?(?:\s|$))/g, '?[redacted]').replace(/#\S*?=\S*?(?=,?(?:\s|$))/g, '#[redacted]');
}

function attrRedactor(strip: (value: string) => string) {
  return (_match: string, prefix: string, value: string): string => {
    const quote = value[0] === '"' || value[0] === "'" ? value[0] : '';
    const inner = quote ? value.slice(1, -1) : value;
    return `${prefix}${quote}${strip(inner)}${quote}`;
  };
}

/** Put where content was removed, so a model (and a person) can see the snippet was shortened. */
export const SHORTENED_MARKER = '<!-- [content shortened] -->';

// One HTML tag, with quoted attribute values allowed to contain ">".
const TAG = String.raw`<(?:[^>"']|"[^"]*"|'[^']*')*>`;
const ROOT_OPEN = new RegExp(String.raw`^\s*<([a-zA-Z][\w:-]*)(?:[^>"']|"[^"]*"|'[^']*')*>`);
// Comments, whole tags, runs of text, or a stray "<" that starts no tag.
const TOKEN_PATTERN = new RegExp(String.raw`<!--[\s\S]*?-->|${TAG}|[^<]+|<`, 'g');
const VOID_ELEMENTS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr',
]);

/**
 * Shortens a snippet to `max` characters without breaking the parts that matter.
 *
 * Almost every axe failure is about the root element's own tag (its attributes,
 * role, aria-*, alt), so that is always kept whole, with the root's closing tag.
 * Inner content is kept from the start, cut only between tags or between words,
 * never inside a tag or attribute, and what is removed is replaced by
 * SHORTENED_MARKER. If the opening tag alone is too long, it falls back to a hard
 * cut ending in "…". Plain string logic, so it stays pure (no DOMParser).
 */
export function truncateSnippet(html: string, max = MAX_SNIPPET_LENGTH): string {
  if (html.length <= max) return html;
  const hardCut = `${html.slice(0, max)}…`;

  const openMatch = ROOT_OPEN.exec(html);
  if (!openMatch) return hardCut;
  const open = openMatch[0];
  const name = openMatch[1].toLowerCase();
  if (open.length + SHORTENED_MARKER.length > max) return hardCut;

  let rest = html.slice(open.length);
  // outerHTML ends with the root's own closing tag, even when the same tag is nested inside.
  const closeMatch = new RegExp(String.raw`</${name}\s*>\s*$`, 'i').exec(rest);
  const selfClosing = /\/\s*>$/.test(open) || VOID_ELEMENTS.has(name);
  let close = '';
  if (closeMatch && !selfClosing) {
    close = closeMatch[0];
    rest = rest.slice(0, closeMatch.index);
  }
  if (open.length + SHORTENED_MARKER.length + close.length > max) close = '';

  let budget = max - open.length - SHORTENED_MARKER.length - close.length;
  let kept = '';
  for (const [token] of rest.matchAll(TOKEN_PATTERN)) {
    if (token.length <= budget) {
      kept += token;
      budget -= token.length;
      continue;
    }
    // Text may be cut between words; a tag or comment is never cut.
    if (!token.startsWith('<')) {
      const words = token.slice(0, budget).match(/^[\s\S]*\s/);
      if (words) kept += words[0];
    }
    break;
  }
  return `${open}${kept}${SHORTENED_MARKER}${close}`;
}

export function redactSnippet(html: string): string {
  let out = html
    .replace(SENSITIVE_ATTR, '$1$2="[redacted]"')
    .replace(URL_ATTR, attrRedactor(stripUrlSecrets))
    .replace(SRCSET_ATTR, attrRedactor(stripSrcsetSecrets))
    .replace(/(<textarea\b[^>]*>)[\s\S]*?(<\/textarea>)/gi, '$1[redacted]$2')
    .replace(TOKEN, '[redacted-token]')
    .replace(EMAIL, '[redacted-email]')
    .replace(PHONE, '[redacted-number]');

  // Shortened only after redaction, so nothing sensitive survives in the kept parts.
  out = truncateSnippet(out);
  return out;
}

/** Redacts free text (such as axe's failure summary), which can quote page content. */
export function redactText(text: string): string {
  return text
    .replace(TOKEN, '[redacted-token]')
    .replace(EMAIL, '[redacted-email]')
    .replace(PHONE, '[redacted-number]');
}
