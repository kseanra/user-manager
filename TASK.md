# R-06 Error boundary and retry with backoff

| Category | Level | Time |
| --- | --- | --- |
| React | Senior | 60 minutes |

## Context

The app has no protection against failures. If any page throws while rendering, React unmounts
the whole tree and the user gets a blank white screen, header included. On the Users page
(`frontend/src/components/UserManagement.tsx`), one dropped request or a short API restart shows
"Failed to load users" in a snackbar that disappears after six seconds, and the only way to try
again is to reload the browser.

Make the app resilient: contain render errors to the page that failed, retry loads that may
succeed on a second attempt, and give the user a clear way to try again. The starter files
`frontend/src/components/ErrorBoundary.tsx` and `frontend/src/utils/retry.ts` declare the API
you must implement; keep those names, props and signatures.

Read `PRACTICAL.md` for how to run the API, the React app and the tests.

## Requirements

- [ ] **Error boundary.** `ErrorBoundary` catches errors thrown while rendering its children and
      shows a fallback instead:
  - the default fallback has `role="alert"`, the text **Something went wrong.** and a
    **Try again** button that resets the boundary and renders the children again;
  - a `fallback` prop, when given, renders instead and receives `{ error, reset }`;
  - `onError(error, info)` is called once for each error caught;
  - when any value in `resetKeys` changes (compared with `Object.is`), a boundary that is
    showing an error resets itself.
- [ ] **App.** In `App.tsx`, wrap the routes, **not the header**, in an `ErrorBoundary` whose
      `resetKeys` contain the current path, so a crashed page keeps the navigation usable and
      going to another page recovers.
- [ ] **Retry helper.** `retryWithBackoff(fn, options)` calls `fn(attempt)` and, while
      `shouldRetry(error, attempt)` says yes and retries remain, waits and tries again. The wait
      before retry *n* is `min(maxDelayMs, baseDelayMs × 2^(n-1))`: with the defaults, 500 ms then
      1000 ms. When it gives up it rejects with the **last** error. No random jitter is needed
      (add it behind an option that is off by default if you want it).
- [ ] **Cancellation.** If `signal` is already aborted, `fn` is never called. If it aborts while
      waiting, the promise rejects at once with an error whose `name` is `AbortError`, and `fn`
      is not called again.
- [ ] **Transient errors.** `isTransientError(error)` is true for a failure with no HTTP response
      (network error, timeout) and for status 408, 429 and any 5xx. It is false for other
      statuses (400, 401, 404, 409, ...) and for cancelled or aborted requests (`name` of
      `AbortError` or `CanceledError`, or axios code `ERR_CANCELED`).
- [ ] **Users page.** Load the users through `retryWithBackoff` with the defaults (2 retries,
      transient errors only). Keep showing "Loading users..." while retrying. When the page
      unmounts, stop retrying.
- [ ] **Inline error.** When loading finally fails, show an MUI `Alert` (which has
      `role="alert"`) in the page, containing **Couldn't load users.** and a **Retry** button that
      starts a new load. Don't rely on the auto-hiding snackbar for this.

## Acceptance criteria

- `npm test -- --watchAll=false` (in `frontend`) passes, including the new tests in
  `frontend/src/utils/retry.test.ts`, `frontend/src/components/ErrorBoundary.test.tsx`,
  `frontend/src/components/UserManagement.retry.test.tsx` and
  `frontend/src/App.errorBoundary.test.tsx`. They fail until you finish the task.
- The existing tests keep passing, and `npm run build` succeeds with no TypeScript errors.
- No new npm packages (so no `react-error-boundary`; write the class yourself).

## Run the tests

```powershell
cd frontend
npm install
npm test -- --watchAll=false
npm run build
```

## Out of scope

- Retrying create, update and delete (they are not idempotent here), offline detection,
  reporting errors to a logging service (just call `onError`).
- Changing the API.

## What we look at

Correct behaviour first, then: an error boundary that resets cleanly (no stale error after
navigation); a retry helper that is pure, cancellable and easy to test with fake timers; a clear
decision about which errors are worth retrying; no state updates or extra requests after the page
unmounts; and accessible error messages. A short `NOTES.md` with any trade-offs you made is
welcome, for example why errors in event handlers and effects are not caught by the boundary.
