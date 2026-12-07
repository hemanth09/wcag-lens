/** Tags we scan for: WCAG 2.0, 2.1 and 2.2 at levels A and AA, plus best practice. */
export const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] as const;

/** File name of the bundled axe-core script (copied into dist/ by vite.config.ts). */
export const AXE_SCRIPT_FILE = 'axe.min.js';

/**
 * Elements inside iframes or shadow DOM have multi-part targets. We can only reach
 * the top-level part, which is the frame or shadow host the element lives in.
 */
export function topLevelSelector(target: readonly string[]): string | undefined {
  return target[0]?.split(' >>> ')[0] || undefined;
}

/** True when the element is inside an iframe or shadow DOM, so only its container can be reached. */
export function isNestedTarget(target: readonly string[]): boolean {
  return target.length > 1 || (target[0]?.includes(' >>> ') ?? false);
}

/**
 * One readable selector for an element, with " >>> " between the frame or shadow
 * host and what is inside it, so it is never mistaken for a descendant selector.
 */
export function formatTarget(target: readonly string[]): string {
  return target.join(' >>> ');
}
