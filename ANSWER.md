# R-05 Shared users query with caching and race-safe refetching — model answer

This branch is one good solution. Compare it with the task branch to see the whole change:
`git diff practical/react-05-users-query-cache-and-race answer/react-05-users-query-cache-and-race`.

## What changed

| File | Change |
| --- | --- |
| `frontend/src/hooks/usersQuery.ts` | A module-level store (snapshot, listeners, latest request number, request in flight) read through `useSyncExternalStore`, plus `invalidateUsers` and `resetUsersCache` |
| `frontend/src/components/UserManagement.tsx` | Reads users from `useUsersQuery()`; create, update and delete call `invalidateUsers()`; no private copy of the list |
| `frontend/src/components/Dashboard.tsx` | Derives its stats from the same query, with no fetch of its own |
| `frontend/src/hooks/usersQuery.extra.test.tsx` | Extra edge-case tests used when reviewing |

## The approach

```ts
function startFetch(): Promise<void> {
  const requestId = ++latestRequest;
  update({ isFetching: true });
  const request = Promise.resolve(userService.getAllUsers()).then(
    (data) => {
      if (requestId !== latestRequest) return;        // a newer request owns the cache
      update({ data, error: undefined, isFetching: false, updatedAt: Date.now(), invalidated: false });
    },
    (error) => {
      if (requestId !== latestRequest) return;
      update({ error, isFetching: false });           // keep the last good data
    });
  inFlight = request;
  request.finally(() => { if (inFlight === request) inFlight = null; });
  return request;
}

function ensureFresh() {                                // called from each subscriber's effect
  if (inFlight) return inFlight;                        // share the running request
  if (isFresh()) return Promise.resolve();              // fresh cache: no request
  return startFetch();
}
```

The hook is `useSyncExternalStore(subscribe, getSnapshot)` plus an effect that calls
`ensureFresh()`. Every change creates a new snapshot object, so React re-renders subscribers and
never reads a torn value during concurrent rendering. `invalidateUsers()` always starts a new
request when someone is subscribed: joining the request in flight would be wrong, because it may
have started before the change being invalidated.

## Key decisions

1. **The store lives outside React.** Cache, request in flight and listeners are module state,
   so data survives unmounting and every component sees the same thing. Copying the data into
   each component's `useState` is what produced the duplicate requests in the first place.
2. **`useSyncExternalStore`, not `useEffect` + `useState`.** It is the React 18+ API for external
   stores: subscription, tear-free reads and the first render already showing cached data.
3. **Latest started request wins.** A counter is simpler and more reliable than comparing
   timestamps or cancelling with `AbortController` alone (an aborted request can still resolve if
   the service ignores the signal). Aborting is a good addition to save bandwidth, not a
   replacement for the check.
4. **Errors don't wipe data.** Showing the last good list with an error is better than an empty
   table, and errors are never treated as fresh, so the next mount retries.
5. **Freshness is a time plus an `invalidated` flag.** A change made by this client must not
   wait 30 seconds to show.
6. **A tiny, explicit API.** `invalidateUsers()` is the only thing pages call after a write;
   they don't know about requests or caches.

## Common mistakes

- A `useEffect` fetch in every component with a shared `useState` lifted to a context, which
  still fetches once per mount and has no freshness rule.
- Joining the in-flight request on invalidation, so a delete made during a load never shows.
- Comparing responses by arrival order, or setting state in every `.then`, so a slow old
  response overwrites a new one.
- Setting `data` to `undefined` or `[]` on error, so the table empties on a transient failure.
- Returning a new object from `getSnapshot` on every call, which loops forever.
- Starting requests during render instead of in an effect or event.
- Forgetting `resetUsersCache` should also drop the request in flight, so tests leak into each
  other.

## When to use a library instead

This is a good fit for one or two shared lists. Once you need it for many endpoints, with keys,
garbage collection, refetch on focus or reconnect, retries, pagination and optimistic updates,
use TanStack Query or SWR. They implement exactly this model (`queryKey`, `staleTime`,
`invalidateQueries`, request deduplication) and are well tested.

## Rubric (10 points)

| Area | Points | Intermediate bar | Senior bar |
| --- | --- | --- | --- |
| Works: visible tests pass, both pages use the query | 4 | Visible tests pass | Visible and extra tests pass |
| Race safety and deduplication | 2 | One request per mount group | Latest started request wins; invalidation never joins a stale request |
| Store design: external store, freshness, errors keep data | 2 | Shared cache that survives unmount | `useSyncExternalStore`, immutable snapshots, clean subscribe/unsubscribe |
| Integration: pages simplified, no duplicated state | 1 | Pages read from the hook | Writes only call `invalidateUsers()`; no private copies of the list |
| Communication: commits or NOTES.md | 1 | Clear enough to follow | Says when TanStack Query or SWR would be the better choice |

A pass is 8 or more for senior.
