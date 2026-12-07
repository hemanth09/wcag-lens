/**
 * Optional permissions, requested at runtime.
 *
 * Every function here must be called directly from a user click, and must not
 * be preceded by an `await`, or Chrome may refuse because the gesture is gone.
 * request() resolves true without a prompt if access is already granted.
 */
import { ALL_SITES, originPattern } from '@/core/scan/access';

export const CLAUDE_ORIGIN = 'https://api.anthropic.com/*';

/** Asks for access to just the site at `url`. */
export function requestSiteAccess(url: string): Promise<boolean> {
  return chrome.permissions.request({ origins: [originPattern(url)] });
}

/** Asks once for access to all http(s) sites, so the panel works as you browse. */
export function requestAllSitesAccess(): Promise<boolean> {
  return chrome.permissions.request({ origins: ALL_SITES });
}

/** Asks for access to the Claude API, only once the user opts in to Claude mode. */
export function requestClaudeAccess(): Promise<boolean> {
  return chrome.permissions.request({ origins: [CLAUDE_ORIGIN] });
}

/**
 * Gives back access to the Claude API once the user stops using Claude mode,
 * so the extension never keeps a permission it no longer needs (R4).
 * Removing a permission needs no user gesture.
 */
export function revokeClaudeAccess(): Promise<boolean> {
  return chrome.permissions.remove({ origins: [CLAUDE_ORIGIN] });
}
