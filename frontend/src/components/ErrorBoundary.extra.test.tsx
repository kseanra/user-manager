import React, { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ErrorBoundary from './ErrorBoundary';
import { retryWithBackoff } from '../utils/retry';

// Task R-06: extra edge cases used when reviewing.

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

function Counter() {
  const [count, setCount] = useState(0);
  return <button onClick={() => setCount((c) => c + 1)}>Count {count}</button>;
}

test('changing resetKeys while there is no error keeps the children and their state', () => {
  const { rerender } = render(
    <ErrorBoundary resetKeys={['a']}>
      <Counter />
    </ErrorBoundary>
  );
  userEvent.click(screen.getByRole('button', { name: 'Count 0' }));

  rerender(
    <ErrorBoundary resetKeys={['b']}>
      <Counter />
    </ErrorBoundary>
  );
  expect(screen.getByRole('button', { name: 'Count 1' })).toBeInTheDocument();
});

test('a child that throws again after Try again is caught again and reported again', () => {
  function AlwaysThrows(): React.ReactElement {
    throw new Error('Still broken');
  }
  const onError = jest.fn();
  render(
    <ErrorBoundary onError={onError}>
      <AlwaysThrows />
    </ErrorBoundary>
  );

  userEvent.click(screen.getByRole('button', { name: 'Try again' }));

  expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong.');
  expect(onError).toHaveBeenCalledTimes(2);
});

test('retries: 0 calls fn exactly once', async () => {
  const error = Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
  const fn = jest.fn().mockRejectedValue(error);

  await expect(retryWithBackoff(fn, { retries: 0 })).rejects.toBe(error);
  expect(fn).toHaveBeenCalledTimes(1);
});

test('an abort while fn is running is not retried', async () => {
  const controller = new AbortController();
  const fn = jest.fn().mockImplementation(async () => {
    controller.abort();
    throw Object.assign(new Error('canceled'), { name: 'CanceledError', code: 'ERR_CANCELED' });
  });

  await expect(retryWithBackoff(fn, { signal: controller.signal })).rejects.toHaveProperty('name', 'CanceledError');
  expect(fn).toHaveBeenCalledTimes(1);
});

test('shouldRetry receives each attempt number', async () => {
  const shouldRetry = jest.fn().mockReturnValue(true);
  const fn = jest.fn().mockRejectedValue(new Error('x'));

  await expect(retryWithBackoff(fn, { retries: 2, baseDelayMs: 1, shouldRetry })).rejects.toThrow('x');
  expect(shouldRetry.mock.calls.map((call) => call[1])).toEqual([1, 2]);
  expect(fn.mock.calls.map((call) => call[0])).toEqual([1, 2, 3]);
});
