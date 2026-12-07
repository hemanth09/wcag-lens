/**
 * Chrome's built-in Gemini Nano, through the Prompt API.
 * Runs entirely on the user's device: free, private, and no API key.
 * Docs: https://developer.chrome.com/docs/extensions/ai/prompt-api
 */
import { RESPONSE_SCHEMA, SYSTEM_PROMPT } from './prompt';

export type OnDeviceStatus = 'unavailable' | 'downloadable' | 'downloading' | 'available';

interface LanguageModelSession {
  prompt(input: string, options?: { responseConstraint?: unknown; signal?: AbortSignal }): Promise<string>;
  clone(options?: { signal?: AbortSignal }): Promise<LanguageModelSession>;
  destroy(): void;
}

interface LanguageModelStatic {
  availability(options?: unknown): Promise<OnDeviceStatus>;
  create(options?: unknown): Promise<LanguageModelSession>;
}

const LANGUAGE_OPTIONS = {
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
};

function api(): LanguageModelStatic | undefined {
  return (globalThis as unknown as { LanguageModel?: LanguageModelStatic }).LanguageModel;
}

export async function onDeviceStatus(): Promise<OnDeviceStatus> {
  const lm = api();
  if (!lm) return 'unavailable';
  try {
    return await lm.availability(LANGUAGE_OPTIONS);
  } catch {
    return 'unavailable';
  }
}

/**
 * The base session holds only the system prompt. We keep the promise (not the
 * session) so two quick clicks share one creation instead of racing to make two.
 */
let baseSession: Promise<LanguageModelSession> | undefined;
const progressListeners = new Set<(fraction: number) => void>();
const statusListeners = new Set<() => void>();

/**
 * Calls `listener` when the on-device status may have changed: a download has
 * started, or the model is ready. Returns a function that unsubscribes.
 */
export function onStatusChange(listener: () => void): () => void {
  statusListeners.add(listener);
  return () => statusListeners.delete(listener);
}

function notifyStatusChange(): void {
  for (const listener of statusListeners) listener();
}

/** Waits for `promise`, but stops waiting (without cancelling it) if `signal` aborts. */
function untilAborted<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(signal.reason);
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(signal.reason);
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
  });
}

/**
 * Creates (or reuses) the base session. If the model has not been downloaded yet,
 * this starts the download, which Chrome requires to happen after a user click.
 */
function getBaseSession(): Promise<LanguageModelSession> {
  if (baseSession) return baseSession;
  const lm = api();
  if (!lm) return Promise.reject(new Error('On-device AI is not available in this browser.'));
  baseSession = lm
    .create({
      ...LANGUAGE_OPTIONS,
      initialPrompts: [{ role: 'system', content: SYSTEM_PROMPT }],
      temperature: 0.2,
      topK: 3,
      monitor(m: EventTarget) {
        m.addEventListener('downloadprogress', (e) => {
          const loaded = (e as unknown as { loaded: number }).loaded;
          for (const listener of progressListeners) listener(loaded);
        });
      },
    })
    .then((session) => {
      notifyStatusChange(); // Downloaded and ready.
      return session;
    })
    .catch((err: unknown) => {
      // Let the next click try again rather than caching the failure.
      baseSession = undefined;
      notifyStatusChange();
      throw err;
    });
  notifyStatusChange(); // A download may have started.
  return baseSession;
}

export async function promptOnDevice(
  userPrompt: string,
  options: { signal?: AbortSignal; onProgress?: (fraction: number) => void } = {},
): Promise<string> {
  const { onProgress, signal } = options;
  if (onProgress) progressListeners.add(onProgress);
  let base: LanguageModelSession;
  try {
    // A first use may download the model, which can take minutes. Cancelling stops
    // this request waiting; Chrome may finish the download in the background.
    base = await untilAborted(getBaseSession(), signal);
  } finally {
    if (onProgress) progressListeners.delete(onProgress);
  }
  // Each issue gets a fresh clone, so earlier answers never leak into later ones
  // and the context window does not fill up over a long session.
  const session = await base.clone({ signal });
  try {
    return await session.prompt(userPrompt, { responseConstraint: RESPONSE_SCHEMA, signal });
  } finally {
    session.destroy();
  }
}
