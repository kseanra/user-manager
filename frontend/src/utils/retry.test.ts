import { retryWithBackoff, isTransientError } from './retry';

// Task R-06: retry with exponential backoff.

const realSetImmediate: (cb: () => void) => void = jest.requireActual('timers').setImmediate;
/** Let pending promise callbacks run (fake timers don't affect this). */
const flush = () => new Promise<void>((resolve) => realSetImmediate(resolve));

const networkError = () => Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
const httpError = (status: number) => Object.assign(new Error(`Request failed with status code ${status}`), { response: { status } });

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

test('returns the first success without waiting', async () => {
  const fn = jest.fn().mockResolvedValue('ok');

  await expect(retryWithBackoff(fn)).resolves.toBe('ok');
  expect(fn).toHaveBeenCalledTimes(1);
  expect(fn).toHaveBeenCalledWith(1);
});

test('retries transient failures after 500 ms, then 1000 ms', async () => {
  const fn = jest
    .fn()
    .mockRejectedValueOnce(networkError())
    .mockRejectedValueOnce(httpError(503))
    .mockResolvedValueOnce('ok');

  const result = retryWithBackoff(fn);
  await flush();
  expect(fn).toHaveBeenCalledTimes(1);

  jest.advanceTimersByTime(499);
  await flush();
  expect(fn).toHaveBeenCalledTimes(1);
  jest.advanceTimersByTime(1);
  await flush();
  expect(fn).toHaveBeenCalledTimes(2);
  expect(fn).toHaveBeenLastCalledWith(2);

  jest.advanceTimersByTime(999);
  await flush();
  expect(fn).toHaveBeenCalledTimes(2);
  jest.advanceTimersByTime(1);
  await flush();
  expect(fn).toHaveBeenCalledTimes(3);

  await expect(result).resolves.toBe('ok');
});

test('gives up after the retries and rejects with the last error', async () => {
  const last = httpError(502);
  const fn = jest.fn().mockRejectedValueOnce(networkError()).mockRejectedValueOnce(httpError(500)).mockRejectedValueOnce(last);

  const result = retryWithBackoff(fn, { retries: 2 });
  const settled = result.catch((e) => e);
  for (let i = 0; i < 5; i++) {
    jest.advanceTimersByTime(5000);
    await flush();
  }

  expect(await settled).toBe(last);
  expect(fn).toHaveBeenCalledTimes(3);
});

test('does not retry an error that should not be retried', async () => {
  const notFound = httpError(404);
  const fn = jest.fn().mockRejectedValue(notFound);

  await expect(retryWithBackoff(fn)).rejects.toBe(notFound);
  expect(fn).toHaveBeenCalledTimes(1);
});

test('uses a custom shouldRetry and caps the delay at maxDelayMs', async () => {
  const fn = jest.fn().mockRejectedValue(httpError(404));
  const shouldRetry = jest.fn().mockReturnValue(true);

  const settled = retryWithBackoff(fn, { retries: 3, baseDelayMs: 1000, maxDelayMs: 1500, shouldRetry }).catch((e) => e);
  await flush();
  expect(shouldRetry).toHaveBeenCalledWith(expect.anything(), 1);

  jest.advanceTimersByTime(1000); // 1st retry after 1000
  await flush();
  expect(fn).toHaveBeenCalledTimes(2);
  jest.advanceTimersByTime(1500); // 2nd after min(2000, 1500)
  await flush();
  expect(fn).toHaveBeenCalledTimes(3);
  jest.advanceTimersByTime(1500); // 3rd after min(4000, 1500)
  await flush();
  expect(fn).toHaveBeenCalledTimes(4);

  expect(await settled).toEqual(expect.objectContaining({ response: { status: 404 } }));
});

test('stops at once when the signal aborts during the wait', async () => {
  const fn = jest.fn().mockRejectedValue(networkError());
  const controller = new AbortController();

  const settled = retryWithBackoff(fn, { signal: controller.signal }).catch((e) => e);
  await flush();
  expect(fn).toHaveBeenCalledTimes(1);

  controller.abort();
  await flush();
  const error = await settled;
  expect(error).toHaveProperty('name', 'AbortError');

  jest.advanceTimersByTime(10_000);
  await flush();
  expect(fn).toHaveBeenCalledTimes(1);
});

test('does not call fn at all when the signal is already aborted', async () => {
  const fn = jest.fn().mockResolvedValue('ok');
  const controller = new AbortController();
  controller.abort();

  await expect(retryWithBackoff(fn, { signal: controller.signal })).rejects.toHaveProperty('name', 'AbortError');
  expect(fn).not.toHaveBeenCalled();
});

test.each([
  ['a network error with no response', networkError(), true],
  ['500', httpError(500), true],
  ['503', httpError(503), true],
  ['408', httpError(408), true],
  ['429', httpError(429), true],
  ['400', httpError(400), false],
  ['401', httpError(401), false],
  ['404', httpError(404), false],
  ['409', httpError(409), false],
  ['a cancelled request', Object.assign(new Error('canceled'), { name: 'CanceledError', code: 'ERR_CANCELED' }), false],
  ['an abort', Object.assign(new Error('aborted'), { name: 'AbortError' }), false],
])('isTransientError: %s -> %s', (_label, error, expected) => {
  expect(isTransientError(error)).toBe(expected);
});
