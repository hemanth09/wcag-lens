import { useCallback, useState } from 'react';
import { isNestedTarget } from '@/core/axe/config';
import { type ElementDetails, type HighlightResult, highlightElement } from '@/platform/scanner';
import { useAnnounce } from '../../../context/AnnouncerContext';

const NO_ACCESS = 'WCAG Lens no longer has access to this page. Scan it again to show elements.';
const NOT_FOUND = 'This element could not be found. The page may have changed since the scan.';
const CONTAINER =
  'This element is inside a frame or component, so the frame or component that contains it is marked.';
const HIDDEN =
  'This element is hidden on the page until it is used, for example a skip link that appears when you press Tab. Its position is marked.';
const NOT_RENDERED =
  'This element is not displayed on the page right now, so it cannot be shown. It may appear later, for example when a menu opens.';

/** Same limit as the details card on the page. */
const MAX_NAME_LENGTH = 80;

/**
 * The details card on the page, said in words for screen reader users, who
 * cannot see it. For example: "Role: link. Accessible text: Skip to main content."
 */
function describe(details: ElementDetails | undefined): string {
  if (!details) return '';
  // Cut like the card on the page, so a long name is not read out in full every time.
  const shown = details.name.length > MAX_NAME_LENGTH ? `${details.name.slice(0, MAX_NAME_LENGTH - 1)}…` : details.name;
  const name = shown ? `Accessible text: ${shown}.` : 'No accessible text.';
  return `Role: ${details.role}. ${name}`;
}

/** The message for each result; an empty string means it worked and needs no explanation. */
function messageFor(result: HighlightResult, target: readonly string[]): string {
  switch (result) {
    case 'not-found':
      return NOT_FOUND;
    case 'not-rendered':
      return NOT_RENDERED;
    case 'hidden':
      return HIDDEN;
    case 'shown':
      return isNestedTarget(target) ? CONTAINER : '';
  }
}

/**
 * Marks an element from the scan on the page. Problems are shown next to the
 * button and, like the outcome, announced through the panel's live region.
 */
export function useHighlight(tabId: number, target: readonly string[]) {
  const announce = useAnnounce();
  const [message, setMessage] = useState('');

  const highlight = useCallback(async () => {
    let next: string;
    let details = '';
    try {
      const outcome = await highlightElement(tabId, target);
      next = messageFor(outcome.status, target);
      details = describe(outcome.details);
    } catch {
      next = NO_ACCESS;
    }
    setMessage(next);
    announce([next || 'Element marked on the page.', details].filter(Boolean).join(' '));
  }, [announce, tabId, target]);

  return { message, highlight };
}
