/**
 * Functions that run inside the scanned page via chrome.scripting.executeScript.
 *
 * Each one is serialised and sent to the page on its own, so it must be
 * self-contained: no imports, no closures, nothing from outside its body.
 */

/**
 * Runs axe on the page. `axe` is defined on window by axe.min.js, injected just before.
 *
 * Results are cut down here, in the page, to what the panel uses: each failing
 * rule with its elements' selector, HTML and summary, and how many frames axe
 * could not test. A large page then never copies hundreds of unused results
 * (check data, passes, other incomplete rules) to the panel.
 */
export async function runAxeInPage(tags: string[]) {
  type Node = { target: unknown[]; html: string; failureSummary?: string };
  type Rule = { id: string; impact?: string | null; help: string; description: string; helpUrl: string; tags: string[]; nodes: Node[] };
  type Results = { url: string; timestamp: string; violations: Rule[]; incomplete: Rule[] };
  const axe = (window as unknown as { axe: { run: (ctx: unknown, opts: unknown) => Promise<Results> } }).axe;
  const results = await axe.run(document, {
    runOnly: { type: 'tag', values: tags },
    // axe keeps only one element per rule for result types not listed here, and
    // 'incomplete' is where it lists each frame it could not test.
    resultTypes: ['violations', 'incomplete'],
    elementRef: false,
  });
  return {
    url: results.url,
    timestamp: results.timestamp,
    violations: results.violations.map(({ id, impact, help, description, helpUrl, tags: ruleTags, nodes }) => ({
      id,
      impact,
      help,
      description,
      helpUrl,
      tags: ruleTags,
      nodes: nodes.map(({ target, html, failureSummary }) => ({ target, html, failureSummary })),
    })),
    // axe's frame-tested check lists each frame it could not run in.
    untestedFrames: results.incomplete.find((rule) => rule.id === 'frame-tested')?.nodes.length ?? 0,
  };
}

/** What "Show on page" managed to do. */
export type HighlightResult = 'shown' | 'hidden' | 'not-rendered' | 'not-found';

/** What the details card shows, also returned so the panel can announce it. */
export interface ElementDetails {
  /** Tag, id and first classes, e.g. "a.govuk-skip-link". */
  label: string;
  width: number;
  height: number;
  /** ARIA role, or "generic" for elements with none (a plain div). */
  role: string;
  /** Accessible name, or "" if it has none. */
  name: string;
}

export interface HighlightOutcome {
  status: HighlightResult;
  details?: ElementDetails;
}

/**
 * Scrolls to an element and marks it for a few seconds with a box drawn over the
 * page, like axe DevTools does. The element itself is never restyled, so a page's
 * own CSS (clip, overflow: hidden, outline: none !important) cannot hide the mark.
 *
 * Returns:
 * - 'shown': marked.
 * - 'hidden': the element is visually hidden (for example a skip link that only
 *   appears on keyboard focus). Its position is marked with a small box.
 * - 'not-rendered': it has no box on the page (display: none), so nothing is drawn.
 * - 'not-found': no element matches, or the selector is not valid here.
 *
 * Only one mark is shown at a time. The record of it lives on window in the
 * extension's isolated world, which persists between injections.
 */
export function highlightInPage(selector: string): HighlightOutcome {
  // Long enough to read the details card.
  const DURATION_MS = 6000;
  const CARD_WIDTH = 320;
  const PADDING = 4;
  const MIN_SIZE = 24;
  // Sets styles with !important, so the page's own CSS cannot hide or move what we draw.
  // It must stay inside this function: Chrome sends the function to the page on its own.
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const set = (node: HTMLElement, props: Record<string, string>) => {
    for (const [prop, value] of Object.entries(props)) node.style.setProperty(prop, value, 'important');
  };
  type Current = { overlay: HTMLElement; timer: number };
  const w = window as unknown as { __wcagLensHighlight?: Current };

  const previous = w.__wcagLensHighlight;
  if (previous) {
    window.clearTimeout(previous.timer);
    previous.overlay.remove();
    w.__wcagLensHighlight = undefined;
  }

  let el: Element | null;
  try {
    el = document.querySelector(selector);
  } catch {
    return { status: 'not-found' }; // The selector is not valid in this document.
  }
  if (!el) return { status: 'not-found' };
  if (el.getClientRects().length === 0) return { status: 'not-rendered' };

  // Respect the user's reduced-motion setting (WCAG 2.3.3).
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });

  const style = window.getComputedStyle(el);
  const rect = el.getBoundingClientRect();
  const clipped =
    style.clipPath.startsWith('inset(50%') || /^rect\(0(px)?,?\s*0(px)?,?\s*0(px)?,?\s*0(px)?\)$/.test(style.clip);
  const hidden =
    clipped || rect.width < 2 || rect.height < 2 || style.visibility === 'hidden' || Number(style.opacity) === 0;

  // Page coordinates, so the box stays on the element while a smooth scroll runs.
  const width = Math.max(rect.width + PADDING * 2, MIN_SIZE);
  const height = Math.max(rect.height + PADDING * 2, MIN_SIZE);
  // Kept inside the page, so a box for an element at the very edge is not cut off.
  const left = Math.max(0, rect.left + window.scrollX + rect.width / 2 - width / 2);
  const top = Math.max(0, rect.top + window.scrollY + rect.height / 2 - height / 2);

  const overlay = document.createElement('div');
  overlay.setAttribute('aria-hidden', 'true');
  overlay.setAttribute('data-wcag-lens-highlight', hidden ? 'hidden' : 'shown');
  const box: Record<string, string> = {
    position: 'absolute',
    left: `${left}px`,
    top: `${top}px`,
    width: `${width}px`,
    height: `${height}px`,
    margin: '0',
    padding: '0',
    'box-sizing': 'border-box',
    border: '3px solid #d4351c',
    'border-radius': '2px',
    background: 'rgba(212, 53, 28, 0.15)',
    // A white ring keeps the box visible on dark backgrounds too.
    'box-shadow': '0 0 0 2px #ffffff',
    'z-index': '2147483647',
    'pointer-events': 'none',
    display: 'block',
    visibility: 'visible',
    opacity: '1',
  };
  set(overlay, box);
  // Role and accessible name, as assistive technology sees them. axe (injected for
  // the scan) computes these the same way it does for its own checks; without it,
  // fall back to the role attribute and aria-label.
  let role = el.getAttribute('role') ?? '';
  let name = el.getAttribute('aria-label') ?? '';
  type VNode = unknown;
  const axe = (window as unknown as {
    axe?: {
      setup: (context: Document) => unknown;
      teardown: () => void;
      utils: { getNodeFromTree: (node: Element) => VNode };
      commons: {
        aria: { getRole: (node: VNode) => string | null; label: (node: VNode) => string | null };
        text: { accessibleTextVirtual: (node: VNode) => string };
      };
    };
  }).axe;
  if (axe) {
    // setup throws if axe is already set up, for example while a rescan is running in
    // this same world. Only tear down what this call set up, or we would wipe the
    // running scan's data; in that case, keep the attribute-based values.
    let ownSetup = false;
    try {
      axe.setup(document);
      ownSetup = true;
      const vNode = axe.utils.getNodeFromTree(el);
      role = axe.commons.aria.getRole(vNode) ?? '';
      // A plain div has no name: its text is content, not a label.
      name = role ? axe.commons.text.accessibleTextVirtual(vNode) : (axe.commons.aria.label(vNode) ?? '');
    } catch {
      // Keep the attribute-based values.
    } finally {
      if (ownSetup) axe.teardown();
    }
  }
  const classes = Array.from(el.classList).slice(0, 2).map((c) => `.${c}`).join('');
  const details: ElementDetails = {
    label: `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${classes}`,
    width: Math.round(rect.width),
    height: Math.round(rect.height),
    role: role || 'generic',
    name: name.replace(/\s+/g, ' ').trim(),
  };

  // The details card, like axe DevTools: below the box, kept inside the page width.
  const card = document.createElement('div');
  const pageWidth = document.documentElement.clientWidth + window.scrollX;
  const cardLeft = Math.min(Math.max(0, left), Math.max(0, pageWidth - CARD_WIDTH - 8));
  set(card, {
    position: 'absolute',
    left: `${cardLeft - left}px`,
    top: `calc(100% + 8px)`,
    width: `${CARD_WIDTH}px`,
    margin: '0',
    padding: '10px 12px',
    'box-sizing': 'border-box',
    background: '#ffffff',
    color: '#0b0c0c',
    border: '2px solid #0b0c0c',
    'border-radius': '6px',
    'box-shadow': '0 4px 12px rgba(0, 0, 0, 0.25)',
    font: '14px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif',
    'text-align': 'left',
    'white-space': 'normal',
    'overflow-wrap': 'anywhere',
  });
  // Built with textContent only, so nothing from the page can become markup.
  const row = (labelText: string, value: string, valueColour = '#0b0c0c') => {
    const line = document.createElement('div');
    set(line, { display: 'flex', 'justify-content': 'space-between', gap: '12px', margin: '2px 0' });
    const key = document.createElement('span');
    key.textContent = labelText;
    set(key, { color: '#505a5f', 'flex-shrink': '0' });
    const val = document.createElement('span');
    val.textContent = value;
    // The value may wrap (a long accessible name); the label beside it stays on one line.
    set(val, { color: valueColour, 'text-align': 'right', 'font-weight': '600', 'min-width': '0' });
    line.append(key, val);
    return line;
  };
  const heading = row(details.label, `${details.width} × ${details.height}`, '#0b0c0c');
  const headingKey = heading.firstElementChild as HTMLElement;
  // In the heading it is the other way round: a long tag and class name wraps, and
  // the size stays on one line, so it never squeezes to one character per line.
  set(headingKey, {
    color: '#942514',
    'font-family': 'ui-monospace, Menlo, Consolas, monospace',
    'font-weight': '600',
    'flex-shrink': '1',
    'min-width': '0',
  });
  set(heading.lastElementChild as HTMLElement, { 'flex-shrink': '0', 'white-space': 'nowrap' });
  set(heading, { 'padding-bottom': '6px', 'border-bottom': '1px solid #b1b4b6', 'margin-bottom': '6px' });
  const nameText = details.name.length > 80 ? `${details.name.slice(0, 79)}…` : details.name;
  card.append(heading, row('Role', details.role), row('Accessible text', nameText || 'None'));
  card.setAttribute('data-wcag-lens-highlight-card', '');
  overlay.append(card);
  document.documentElement.append(overlay);

  const timer = window.setTimeout(() => {
    overlay.remove();
    if (w.__wcagLensHighlight?.overlay === overlay) w.__wcagLensHighlight = undefined;
  }, DURATION_MS);
  w.__wcagLensHighlight = { overlay, timer };
  return { status: hidden ? 'hidden' : 'shown', details };
}
