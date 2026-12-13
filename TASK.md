# R-05 Shared users query with caching and race-safe refetching

| Category | Level | Time |
| --- | --- | --- |
| React | Senior | 60 minutes |

## Context

The Dashboard and the Users page each call `userService.getAllUsers()` in their own
`useEffect`. Every visit fetches the whole list again, the Users page shows "Loading users..."
each time you switch tabs, two components on one screen would make two identical requests, and a
slow, older response can land after a newer one and put stale names back on screen.

The team doesn't want to add a data-fetching library yet. Build a small **shared query** for the
users list instead: one cache, one request in flight, stale-while-revalidate, and a way to
invalidate it after a change. The starter file `frontend/src/hooks/usersQuery.ts` declares the
API you must implement (`useUsersQuery`, `invalidateUsers`, `resetUsersCache` and
`STALE_TIME_MS`); keep those names and signatures.

Read `PRACTICAL.md` for how to run the API, the React app and the tests.

## Requirements

- [ ] **Hook.** `useUsersQuery()` returns `{ data, error, isLoading, isFetching, refetch }` as
      documented in the starter file. `isLoading` is true only while there is no data yet.
- [ ] **One request.** Any number of components that mount at the same time share **one**
      `getAllUsers()` call.
- [ ] **Fresh cache.** The data lives outside the components and survives unmounting. A component
      that mounts within `STALE_TIME_MS` (30 seconds) of the last successful fetch shows the
      cached users **on its first render**, with no request.
- [ ] **Stale-while-revalidate.** When the cache is older than that, a new component shows the
      cached users at once and refetches in the background, then shows the new list.
- [ ] **Invalidation.** `invalidateUsers()` starts a new request at once if any component is using
      the query (even if another request is already running, because the data may have changed
      since it started), updates every subscriber, and resolves when it settles. With no
      subscribers, the next component that mounts fetches.
- [ ] **No races.** Only the most recently **started** request may change the cache. An older
      response that arrives later is ignored.
- [ ] **Errors.** A failed request sets `error` but keeps the last good `data`. The next successful
      request clears `error`. `refetch()` fetches again, even when the data is fresh.
- [ ] **Use it.** The Dashboard and the Users page read users from `useUsersQuery()`. After a
      create, update or delete, the Users page calls `invalidateUsers()` instead of reloading its
      own copy. Switching between the two pages within 30 seconds makes no new request.
- [ ] **Clean up.** Components unsubscribe when they unmount. `resetUsersCache()` forgets the
      data, the error and any request in flight (the tests call it before each test).

## Acceptance criteria

- `npm test -- --watchAll=false` (in `frontend`) passes, including the new tests in
  `frontend/src/hooks/usersQuery.test.tsx`. They fail until you finish the task.
- The existing tests keep passing, and `npm run build` succeeds with no TypeScript errors.
- No new npm packages. (React's own `useSyncExternalStore` is allowed and recommended.)

## Run the tests

```powershell
cd frontend
npm install
npm test -- --watchAll=false
npm run build
```

## Out of scope

- A generic cache for every endpoint, retries with backoff, garbage collection of unused data,
  refetch on window focus, optimistic updates.
- Changing the API.

## What we look at

Correct behaviour first, then: a store outside React that components subscribe to (rather than
state copied into every component); how you decide which response is allowed to win; no request
storms when several components mount; a hook that is easy to test on its own; and how cleanly
the two pages use it. A short `NOTES.md` saying when you would switch to TanStack Query or SWR
is welcome.
