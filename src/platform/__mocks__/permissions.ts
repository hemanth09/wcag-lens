/** Fake used by vi.mock('@/platform/permissions'). Grants everything unless a test says otherwise. */
export const CLAUDE_ORIGIN = 'https://api.anthropic.com/*';
export const requestSiteAccess = vi.fn(async (_url: string) => true);
export const requestAllSitesAccess = vi.fn(async () => true);
export const requestClaudeAccess = vi.fn(async () => true);
export const revokeClaudeAccess = vi.fn(async () => true);
