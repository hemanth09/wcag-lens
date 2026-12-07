import type { FixSuggestion, Issue, IssueNode, Settings } from '@/core/types';
import { ClaudeError, promptClaude } from './claude';
import { onDeviceStatus, promptOnDevice } from './onDevice';
import { buildUserPrompt, libraryFix, parseModelReply, RESPONSE_SCHEMA } from './prompt';

export type Engine = 'claude' | 'on-device' | 'library';

/** Decides which engine to use, based on the user's choice and what is available. */
export async function chooseEngine(settings: Settings): Promise<Engine> {
  switch (settings.aiMode) {
    case 'off':
      return 'library';
    case 'claude':
      return settings.claudeApiKey ? 'claude' : 'library';
    case 'on-device':
    case 'auto': {
      const status = await onDeviceStatus();
      return status === 'unavailable' ? 'library' : 'on-device';
    }
  }
}

/** Output room for one explain request (thinking included). Only what is used is billed. */
export const EXPLAIN_MAX_TOKENS = 4000;

export const NO_ACCESS_NOTICE =
  'Claude mode needs permission to contact api.anthropic.com, which was not given. This is the built-in guidance.';

export const NO_KEY_NOTICE =
  'Claude mode is on, but no API key is saved. Add one in Settings to get AI suggestions. This is the built-in guidance.';

/**
 * True when the next on-device answer would first download Chrome's model, which
 * is large, so the user should be asked before it starts.
 */
export async function needsModelDownload(settings: Settings): Promise<boolean> {
  if (settings.aiMode !== 'auto' && settings.aiMode !== 'on-device') return false;
  return (await onDeviceStatus()) === 'downloadable';
}

/** Says why the AI did not answer, for the notice above the built-in guidance. */
function fallbackNotice(engine: Exclude<Engine, 'library'>, err: unknown): string {
  if (engine === 'claude') {
    const reason = err instanceof Error ? err.message : 'Claude could not answer.';
    return `${reason} Showing the built-in guidance instead.`;
  }
  return 'On-device AI could not answer on this device, so this is the built-in guidance.';
}

/**
 * Explains one failing element and suggests a fix.
 *
 * Always gives a useful answer (R7): if the chosen AI fails, the built-in guidance
 * is returned with a notice saying why. Only a cancel (the signal) is rethrown.
 */
export async function explainIssue(
  issue: Issue,
  node: IssueNode,
  settings: Settings,
  options: {
    signal?: AbortSignal;
    onProgress?: (fraction: number) => void;
    /** False if the user refused access to api.anthropic.com for this request. */
    claudeAllowed?: boolean;
  } = {},
): Promise<FixSuggestion> {
  const engine = await chooseEngine(settings);
  if (engine === 'library') {
    // Claude mode with no key: say why there is no AI answer, rather than leaving the user guessing.
    if (settings.aiMode === 'claude') return { ...libraryFix(issue), notice: NO_KEY_NOTICE };
    return libraryFix(issue);
  }

  if (engine === 'claude' && options.claudeAllowed === false) {
    return { ...libraryFix(issue), notice: NO_ACCESS_NOTICE, canRetry: true };
  }

  const prompt = buildUserPrompt(issue, node, settings.stack);
  try {
    const reply =
      engine === 'claude'
        ? await promptClaude(prompt, settings.claudeApiKey, settings.claudeModel, {
            signal: options.signal,
            schema: RESPONSE_SCHEMA,
            // A fix for one element needs little reasoning. Recent models think by
            // default and thinking counts towards max_tokens, so keep it low and
            // leave room, or long answers are cut off and fall back to built-in guidance.
            effort: 'low',
            maxTokens: EXPLAIN_MAX_TOKENS,
          })
        : await promptOnDevice(prompt, options);
    return parseModelReply(reply, engine);
  } catch (err) {
    if (options.signal?.aborted) throw err;
    console.warn(err);
    const retryAfterSeconds = err instanceof ClaudeError ? err.retryAfterSeconds : undefined;
    return {
      ...libraryFix(issue),
      notice: fallbackNotice(engine, err),
      canRetry: true,
      ...(retryAfterSeconds ? { retryAfterSeconds } : {}),
    };
  }
}
