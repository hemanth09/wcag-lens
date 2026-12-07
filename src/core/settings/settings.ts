import type { AiMode, Settings, TargetStack } from '../types';

export const DEFAULT_CLAUDE_MODEL = 'claude-sonnet-5-5';

export const DEFAULT_SETTINGS: Settings = {
  aiMode: 'auto',
  stack: 'html',
  claudeApiKey: '',
  claudeModel: DEFAULT_CLAUDE_MODEL,
};

const AI_MODES: readonly AiMode[] = ['auto', 'on-device', 'claude', 'off'];
const STACKS: readonly TargetStack[] = ['html', 'react', 'nunjucks', 'govuk'];

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

/**
 * Validates whatever is in storage, field by field. Stored data may come from an
 * older version, or be corrupt, so we never trust its shape.
 */
export function sanitizeSettings(raw: unknown): Settings {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    aiMode: pick(s.aiMode, AI_MODES, DEFAULT_SETTINGS.aiMode),
    stack: pick(s.stack, STACKS, DEFAULT_SETTINGS.stack),
    claudeApiKey: typeof s.claudeApiKey === 'string' ? s.claudeApiKey.trim() : '',
    claudeModel:
      typeof s.claudeModel === 'string' && s.claudeModel.trim() ? s.claudeModel.trim() : DEFAULT_CLAUDE_MODEL,
  };
}

/** Shows enough of a key to recognise it, never the secret middle. */
export function maskKey(key: string): string {
  if (!key) return '';
  return key.length <= 12 ? '••••' : `${key.slice(0, 7)}…${key.slice(-4)}`;
}
