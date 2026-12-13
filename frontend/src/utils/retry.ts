// Task R-06: retry with exponential backoff. See TASK.md.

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

/**
 * Call fn (with the 1-based attempt number) until it succeeds, it fails with an error that
 * shouldn't be retried, the retries run out (reject with the last error), or signal aborts.
 */
export function retryWithBackoff<T>(fn: (attempt: number) => Promise<T>, options: RetryOptions = {}): Promise<T> {
  // TODO(task R-06): retry with backoff.
  throw new Error('retryWithBackoff is not implemented yet (task R-06)');
}

/**
 * True for failures that may succeed if tried again: no response at all (network error,
 * timeout), 5xx, 408 and 429. False for other HTTP statuses and for cancelled requests.
 */
export function isTransientError(error: unknown): boolean {
  // TODO(task R-06)
  throw new Error('isTransientError is not implemented yet (task R-06)');
}
