// Task R-06: retry with exponential backoff.

export interface RetryOptions {
  /** How many times to retry after the first attempt. Default 2 (so at most 3 calls). */
  retries?: number;
  /** The delay before the first retry, doubled for each retry after it. Default 500 ms. */
  baseDelayMs?: number;
  /** No delay is longer than this. Default 5000 ms. */
  maxDelayMs?: number;
  /** Decides whether an error is worth retrying. Default: isTransientError. */
  shouldRetry?: (error: unknown, attempt: number) => boolean;
  /** Stops waiting and retrying when aborted. */
  signal?: AbortSignal;
}

function abortError(): Error {
  const error = new Error('The operation was aborted.');
  error.name = 'AbortError';
  return error;
}

/** Wait for ms, or reject with an AbortError as soon as the signal aborts. */
function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError());
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Call fn (with the 1-based attempt number) until it succeeds, it fails with an error that
 * shouldn't be retried, the retries run out (reject with the last error), or signal aborts.
 */
export async function retryWithBackoff<T>(fn: (attempt: number) => Promise<T>, options: RetryOptions = {}): Promise<T> {
  const { retries = 2, baseDelayMs = 500, maxDelayMs = 5000, shouldRetry = isTransientError, signal } = options;

  for (let attempt = 1; ; attempt++) {
    if (signal?.aborted) throw abortError();
    try {
      return await fn(attempt);
    } catch (error) {
      const retriesUsed = attempt - 1;
      if (retriesUsed >= retries || signal?.aborted || !shouldRetry(error, attempt)) throw error;
      await wait(Math.min(maxDelayMs, baseDelayMs * 2 ** retriesUsed), signal);
    }
  }
}

interface ErrorLike {
  name?: unknown;
  code?: unknown;
  response?: { status?: unknown };
}

/**
 * True for failures that may succeed if tried again: no response at all (network error,
 * timeout), 5xx, 408 and 429. False for other HTTP statuses and for cancelled requests.
 */
export function isTransientError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const e = error as ErrorLike;

  if (e.name === 'AbortError' || e.name === 'CanceledError' || e.code === 'ERR_CANCELED') return false;

  const status = e.response?.status;
  if (typeof status !== 'number') return true; // the request never got an HTTP answer
  return status >= 500 || status === 408 || status === 429;
}
