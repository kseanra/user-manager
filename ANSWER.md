# R-06 Error boundary and retry with backoff — model answer

This branch is one good solution. Compare it with the task branch to see the whole change:
`git diff practical/react-06-error-boundary-and-retry answer/react-06-error-boundary-and-retry`.

## What changed

| File | Change |
| --- | --- |
| `frontend/src/components/ErrorBoundary.tsx` | A class component with `getDerivedStateFromError`, `componentDidCatch` → `onError`, a `reset` method, `resetKeys` checked in `componentDidUpdate`, and an MUI `Alert` as the default fallback |
| `frontend/src/utils/retry.ts` | `retryWithBackoff` (a loop with capped exponential delays and an abortable `wait`) and `isTransientError` |
| `frontend/src/components/UserManagement.tsx` | Loads through `retryWithBackoff` with an `AbortController` per load, aborted on unmount; an inline `Alert` with **Retry** when loading fails |
| `frontend/src/App.tsx` | An `AppRoutes` component that wraps the routes in `ErrorBoundary` with `resetKeys={[location.pathname]}` |
| `frontend/src/components/ErrorBoundary.extra.test.tsx` | Extra edge-case tests used when reviewing |

## The approach

```ts
export async function retryWithBackoff<T>(fn: (attempt: number) => Promise<T>, options: RetryOptions = {}) {
  const { retries = 2, baseDelayMs = 500, maxDelayMs = 5000, shouldRetry = isTransientError, signal } = options;
  for (let attempt = 1; ; attempt++) {
    if (signal?.aborted) throw abortError();
    try {
      return await fn(attempt);
    } catch (error) {
      const retriesUsed = attempt - 1;
      if (retriesUsed >= retries || signal?.aborted || !shouldRetry(error, attempt)) throw error;
      await wait(Math.min(maxDelayMs, baseDelayMs * 2 ** retriesUsed), signal); // rejects on abort
    }
  }
}
```

The boundary is the standard pattern: `getDerivedStateFromError` switches to the fallback during
render, `componentDidCatch` reports, and `componentDidUpdate` compares `resetKeys` element by
element with `Object.is` and resets only while an error is showing. In `App.tsx` the boundary has
to sit inside the router to read `useLocation()`, which is why the routes move into a small
`AppRoutes` component.

## Key decisions

1. **Boundary around the routes, not the app.** The header stays usable, so the user can leave a
   broken page, and the path as a reset key means leaving it clears the error. One boundary per
   independent widget is the next step on a busy dashboard.
2. **Retry only what may succeed.** Network failures, 408, 429 and 5xx can be transient. A 400,
   401, 403 or 404 will fail the same way again, and retrying only delays the real message.
   Cancelled requests are never retried.
3. **Exponential backoff with a cap.** 500 ms, 1000 ms, ... gives a restarting API time to come
   back without hammering it. In production add jitter (random spread) so many clients don't
   retry in lockstep, and honour `Retry-After` on 429 and 503.
4. **Cancellation is part of the contract.** The wait listens to the `AbortSignal`, and the page
   aborts on unmount and when a new load starts, so no request or state update happens after the
   user leaves. Ignoring the result of an aborted load also prevents an old load from
   overwriting a newer one.
5. **A persistent, actionable error.** An inline `Alert` with a Retry button stays until the
   user acts; a snackbar that hides itself after six seconds leaves the page empty with no
   explanation. MUI's `Alert` has `role="alert"`, so screen readers announce it.
6. **Reads only.** Create, update and delete are not retried automatically: without an
   idempotency key, a retried POST can create the user twice.

## What an error boundary does not catch

Errors in event handlers, in effects and async code (a rejected promise in `useEffect`), in
server rendering, and in the boundary itself. That is why the Users page handles load failures
itself, and the boundary is the safety net for bugs during rendering. To route async errors to a
boundary on purpose, set state with a function that throws (`setState(() => { throw error; })`),
or use React 19's `use()` with Suspense.

## Common mistakes

- A boundary written as a function component (only class components can be boundaries).
- Putting the boundary around the whole app, so the header disappears with the page.
- Resetting on every update, or comparing `resetKeys` arrays by reference so a new array on
  each render resets constantly.
- Retrying every error, including 401 and 404, or retrying forever.
- A `setTimeout` loop with no cancellation, so retries continue after the user leaves the page.
- Rejecting with the first error instead of the last one, which hides what finally went wrong.
- Showing the final failure only in the auto-hiding snackbar.

## Rubric (10 points)

| Area | Points | Intermediate bar | Senior bar |
| --- | --- | --- | --- |
| Works: visible tests pass, crashes contained, loads retried | 4 | Visible tests pass | Visible and extra tests pass |
| Retry helper: backoff, cap, last error, abort | 2 | Retries with delays | Pure, cancellable, testable with fake timers; transient errors only |
| Error boundary: reset, `resetKeys`, placement under the header | 2 | Catches and shows a fallback | Clean reset semantics; resets on navigation; reports via `onError` |
| UX and accessibility: inline error, Retry, no work after unmount | 1 | Error with a retry button | `role="alert"`, loading state while retrying, aborted on unmount |
| Communication: commits or NOTES.md | 1 | Clear enough to follow | Explains what boundaries don't catch, jitter and `Retry-After` |

A pass is 8 or more for senior.
