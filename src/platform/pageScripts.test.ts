import { highlightInPage, runAxeInPage } from './pageScripts';

/** A rectangle for getBoundingClientRect (jsdom has no layout). */
function box(x: number, y: number, width: number, height: number): DOMRect {
  return { x, y, left: x, top: y, width, height, right: x + width, bottom: y + height, toJSON: () => ({}) } as DOMRect;
}

/** Gives an element a layout box, as a real browser would. */
function layOut(el: Element, rect: DOMRect): void {
  el.getBoundingClientRect = () => rect;
  el.getClientRects = () => [rect] as unknown as DOMRectList;
}

const overlay = () => document.querySelector<HTMLElement>('[data-wcag-lens-highlight]');
const chart = () => document.getElementById('chart')!;

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML =
    '<img id="chart" style="outline: 1px dotted blue"><a id="skip" class="skip" href="#main">Skip</a><p id="gone" style="display: none">x</p>';
  layOut(chart(), box(100, 200, 40, 30));
  window.matchMedia = vi.fn<(query: string) => MediaQueryList>(() => ({ matches: false }) as MediaQueryList);
  Element.prototype.scrollIntoView = vi.fn<(arg?: boolean | ScrollIntoViewOptions) => void>();
});

afterEach(() => {
  vi.useRealTimers();
  document.querySelectorAll('[data-wcag-lens-highlight]').forEach((el) => el.remove());
  delete (window as unknown as { __wcagLensHighlight?: unknown }).__wcagLensHighlight;
});

describe('highlightInPage', () => {
  it('draws a box over the element, without restyling it, then removes the box', () => {
    expect(highlightInPage('#chart').status).toBe('shown');
    const marker = overlay()!;
    expect(marker).toHaveAttribute('aria-hidden', 'true');
    // 4px of padding round the 40 × 30 element.
    expect(marker.style.getPropertyValue('left')).toBe('96px');
    expect(marker.style.getPropertyValue('top')).toBe('196px');
    expect(marker.style.getPropertyValue('width')).toBe('48px');
    expect(marker.style.getPropertyValue('height')).toBe('38px');
    // !important, so the page cannot hide it.
    expect(marker.style.getPropertyPriority('display')).toBe('important');
    expect(chart().style.outline).toBe('1px dotted blue'); // The page's element is untouched.

    vi.advanceTimersByTime(6000);
    expect(overlay()).toBeNull();
  });

  it('shows one box at a time, and restarts the timer when clicked again', () => {
    highlightInPage('#chart');
    vi.advanceTimersByTime(4000);
    highlightInPage('#chart');
    expect(document.querySelectorAll('[data-wcag-lens-highlight]')).toHaveLength(1);

    vi.advanceTimersByTime(5500);
    expect(overlay()).not.toBeNull();
    vi.advanceTimersByTime(500);
    expect(overlay()).toBeNull();
  });

  it('marks the position of a visually hidden element, such as a GOV.UK skip link, and says so', () => {
    const skip = document.getElementById('skip')!;
    layOut(skip, box(0, 255, 1, 1));
    skip.style.clipPath = 'inset(50%)';

    expect(highlightInPage('#skip').status).toBe('hidden');
    const marker = overlay()!;
    expect(marker.dataset.wcagLensHighlight).toBe('hidden');
    // Big enough to see, centred on the element.
    expect(marker.style.getPropertyValue('width')).toBe('24px');
    expect(marker.style.getPropertyValue('height')).toBe('24px');
    // At the left edge, so the box starts at 0 rather than off the page.
    expect(marker.style.getPropertyValue('left')).toBe('0px');
  });

  it('treats a clip of rect(0, 0, 0, 0) as hidden too', () => {
    const skip = document.getElementById('skip')!;
    layOut(skip, box(0, 0, 30, 10));
    skip.style.clip = 'rect(0px, 0px, 0px, 0px)';
    expect(highlightInPage('#skip').status).toBe('hidden');
  });

  it('draws nothing for an element that is not displayed', () => {
    expect(highlightInPage('#gone')).toEqual({ status: 'not-rendered' });
    expect(overlay()).toBeNull();
  });

  it('reports missing elements and invalid selectors', () => {
    expect(highlightInPage('#missing')).toEqual({ status: 'not-found' });
    expect(highlightInPage('##not a selector')).toEqual({ status: 'not-found' });
  });

  it('shows a details card with the element, its size, role and accessible text', () => {
    const outcome = highlightInPage('#chart');
    expect(outcome.details).toEqual({ label: 'img#chart', width: 40, height: 30, role: 'generic', name: '' });
    const card = document.querySelector<HTMLElement>('[data-wcag-lens-highlight-card]')!;
    expect(card).toHaveTextContent('img#chart40 × 30');
    expect(card).toHaveTextContent('Rolegeneric');
    expect(card).toHaveTextContent('Accessible textNone');
    expect(overlay()).toContainElement(card); // Removed with the box.
  });

  it('keeps the size on one line when the tag and class name is long', () => {
    highlightInPage('#chart');
    const heading = document.querySelector('[data-wcag-lens-highlight-card]')!.firstElementChild!;
    const [name, size] = Array.from(heading.children) as HTMLElement[];
    expect(size.style.getPropertyValue('white-space')).toBe('nowrap');
    expect(size.style.getPropertyValue('flex-shrink')).toBe('0');
    expect(name.style.getPropertyValue('min-width')).toBe('0px'); // So the long name wraps instead.
  });

  it('uses axe, when the scan has loaded it, for the role and accessible name', () => {
    const teardown = vi.fn<() => void>();
    (window as unknown as { axe: unknown }).axe = {
      setup: () => undefined,
      teardown,
      utils: { getNodeFromTree: (node: Element) => node },
      commons: {
        aria: { getRole: () => 'link', label: () => null },
        text: { accessibleTextVirtual: () => '  Skip to   main content ' },
      },
    };
    const skip = document.getElementById('skip')!;
    layOut(skip, box(0, 255, 1, 1));
    try {
      const { details } = highlightInPage('#skip');
      expect(details).toMatchObject({ label: 'a#skip.skip', role: 'link', name: 'Skip to main content' });
      expect(teardown).toHaveBeenCalledTimes(1); // axe is left as the scan left it.
    } finally {
      delete (window as unknown as { axe?: unknown }).axe;
    }
  });

  it('leaves a running scan alone when axe is already set up', () => {
    const teardown = vi.fn<() => void>();
    (window as unknown as { axe: unknown }).axe = {
      setup: () => {
        throw new Error('Axe is already setup. Call `axe.teardown()` before calling `axe.setup` again.');
      },
      teardown,
      utils: { getNodeFromTree: (node: Element) => node },
      commons: { aria: { getRole: () => 'link', label: () => null }, text: { accessibleTextVirtual: () => 'x' } },
    };
    const skip = document.getElementById('skip')!;
    skip.setAttribute('aria-label', 'Skip ahead');
    layOut(skip, box(0, 0, 80, 20));
    try {
      const { status, details } = highlightInPage('#skip');
      expect(status).toBe('shown');
      expect(teardown).not.toHaveBeenCalled(); // The scan's data is not wiped.
      expect(details).toMatchObject({ role: 'generic', name: 'Skip ahead' }); // Attribute fallback.
    } finally {
      delete (window as unknown as { axe?: unknown }).axe;
    }
  });

  it('falls back to role and aria-label attributes without axe', () => {
    const skip = document.getElementById('skip')!;
    skip.setAttribute('role', 'button');
    skip.setAttribute('aria-label', 'Skip ahead');
    layOut(skip, box(0, 0, 80, 20));
    expect(highlightInPage('#skip').details).toMatchObject({ role: 'button', name: 'Skip ahead' });
  });

  it('shows page text in the card as text, never as markup', () => {
    const skip = document.getElementById('skip')!;
    skip.setAttribute('aria-label', '<img src=x onerror="alert(1)">');
    layOut(skip, box(0, 0, 80, 20));
    highlightInPage('#skip');
    const card = document.querySelector('[data-wcag-lens-highlight-card]')!;
    expect(card.querySelector('img')).toBeNull();
    expect(card).toHaveTextContent('<img src=x onerror="alert(1)">');
  });

    it('scrolls instantly when the user prefers reduced motion', () => {
    window.matchMedia = vi.fn<(query: string) => MediaQueryList>(() => ({ matches: true }) as MediaQueryList);
    highlightInPage('#chart');
    expect(chart().scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto', block: 'center' });
  });
});

function axeResults() {
  const checks = { any: [{ data: 'lots', relatedNodes: [{ html: 'big page html' }] }] };
  const node = { target: ['#a'], html: '<input id="a">', failureSummary: 'Fix this', ...checks };
  const rule = { impact: 'critical', help: 'Help', description: 'Desc', helpUrl: 'https://x', tags: ['wcag2a'] };
  return {
    url: 'https://example.com/',
    timestamp: '2026-12-05T10:00:00.000Z',
    violations: [{ id: 'label', ...rule, nodes: [node] }],
    passes: [{ id: 'image-alt', ...rule, nodes: [node] }],
    incomplete: [
      { id: 'color-contrast', ...rule, nodes: [node, node, node] },
      { id: 'frame-tested', ...rule, nodes: [node, node] },
    ],
  };
}

describe('runAxeInPage', () => {
  afterEach(() => {
    delete (window as unknown as { axe?: unknown }).axe;
  });

  it('asks axe for every incomplete element, which is where it lists untested frames', async () => {
    const run = vi.fn<(ctx: unknown, opts: unknown) => Promise<unknown>>().mockResolvedValue(axeResults());
    (window as unknown as { axe: unknown }).axe = { run };
    await runAxeInPage(['wcag2a']);
    expect(run).toHaveBeenCalledWith(document, expect.objectContaining({ resultTypes: ['violations', 'incomplete'] }));
  });

  it('sends back only what the panel uses, and counts untested frames', async () => {
    (window as unknown as { axe: unknown }).axe = { run: async () => axeResults() };
    const out = await runAxeInPage(['wcag2a']);
    expect(out).toEqual({
      url: 'https://example.com/',
      timestamp: '2026-12-05T10:00:00.000Z',
      violations: [
        {
          id: 'label',
          impact: 'critical',
          help: 'Help',
          description: 'Desc',
          helpUrl: 'https://x',
          tags: ['wcag2a'],
          nodes: [{ target: ['#a'], html: '<input id="a">', failureSummary: 'Fix this' }],
        },
      ],
      untestedFrames: 2,
    });
    expect(JSON.stringify(out)).not.toContain('big page html');
  });
});
