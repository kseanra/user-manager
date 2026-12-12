# R-01 User detail page: model answer

This branch is one good solution. Compare it with the task branch to see the whole change:
`git diff practical/react-01-user-detail-page answer/react-01-user-detail-page`.

## What changed

| File | Change |
| --- | --- |
| `frontend/src/services/userService.ts` | `getUserById` calls `GET /users/{id}` and returns `User \| null`. An empty 200 body becomes `null` |
| `frontend/src/components/UserDetail.tsx` | The page: one `LoadState` union drives the loading, loaded, not-found and error views |
| `frontend/src/components/UserManagement.tsx` | Each name is an MUI `Link` rendered as a React Router `Link` to `/users/{id}` |
| `frontend/src/components/UserDetail.extra.test.tsx` | Extra edge-case tests used when reviewing |

## Key decisions

1. **One state union instead of three booleans.** `loading`, `error` and `user` as separate
   `useState`s allow impossible mixes (loading and error at once). A discriminated union makes
   each view explicit and lets TypeScript check it.
2. **Validate the route parameter.** `useParams` gives a string. `/users/abc` would become
   `NaN` and call `/users/NaN`. The page treats anything that is not a positive whole number
   as not found and skips the request.
3. **Two kinds of "not found".** Today's API answers 200 with an empty body for an unknown id,
   and a fixed API (task A-01) answers 404. The service turns the empty body into `null`, and
   the page treats `null` and a 404 the same way, so the page works with both.
4. **Ignore stale responses.** The effect sets `cancelled = true` in its cleanup. If the user
   moves from `/users/1` to `/users/2`, or leaves, a slow response for 1 can't overwrite the
   page. An `AbortController` passed to axios also works and cancels the request itself.
5. **Real links, not `onClick` + `navigate`.** A link supports middle-click, "open in new tab"
   and screen readers.

## Common mistakes

- `useEffect` with `[]` instead of `[id]`, so changing the URL keeps showing the old user.
- `Number(id)` without a check, which calls the API with `NaN`.
- Treating every error as "not found", which hides a server that is down.
- Leaving `return new Promise(() => {})` and mocking around it.
- Using `any` for the error. `axios.isAxiosError(err)` narrows it properly.

## Rubric (10 points)

| Area | Points | Intermediate bar | Senior bar |
| --- | --- | --- | --- |
| Works: visible tests pass, link and Back work | 4 | All visible tests pass | All visible and extra tests pass |
| States: loading, not found (404 and empty), error | 2 | Loading and not-found shown | All four states, error separate from not found |
| Correctness details: `[id]` dependency, id validation, stale responses | 2 | `[id]` dependency | All three handled, or explained in NOTES.md |
| Code quality: types, no `any`, small readable component | 1 | Typed props and state | State modelled as a union or similar |
| Communication: commits or NOTES.md explain trade-offs | 1 | Clear enough to follow | Trade-offs named |

A pass is 6 or more for intermediate and 8 or more for senior.
