# R-02 Search and pagination: model answer

This branch is one good solution. Compare it with the task branch to see the whole change:
`git diff practical/react-02-search-and-pagination answer/react-02-search-and-pagination`.

## What changed

| File | Change |
| --- | --- |
| `frontend/src/hooks/useDebouncedValue.ts` | A small reusable hook: returns a value only after it stops changing for N ms |
| `frontend/src/components/UserManagement.tsx` | Search text, page and rows-per-page state. The filtered and paged rows are derived with `useMemo` and `slice` |
| `frontend/src/components/UserManagement.search.extra.test.tsx` | Extra edge-case tests used when reviewing |

## Key decisions

1. **Derive, don't copy.** Only `users`, `search`, `page` and `rowsPerPage` are state.
   `filteredUsers` and `pageUsers` are computed from them. Storing a `filteredUsers` copy in
   state is the most common source of bugs here, because it goes stale after Add, Edit or Delete
   reloads `users`.
2. **Debounce the value, not the handler.** The text box updates at once, so typing feels
   normal, and `useDebouncedValue` gives the filter the text 300 ms later. The effect clears its
   timer on every change and on unmount, so no timer outlives the page.
3. **Keep the page in range by deriving it.** `currentPage = min(page, lastPage)` handles a
   delete that empties the last page, and a smaller result set, with no extra effect.
4. **Reset to page 1 on a new search.** An effect on the debounced query sets `page` to 0, so
   the reset happens when the filter changes, not on every key press. Changing rows per page
   resets it in its own handler.
5. **Two empty messages.** "No users found" (the list is empty) and "No users match your
   search." (the filter removed everything) mean different things to the user.

## Common mistakes

- Filtering on every key press, or a `setTimeout` without `clearTimeout`, so old searches
  apply after newer ones.
- `count={users.length}` on the pagination bar instead of the filtered length.
- Forgetting to reset the page, so a search shows an empty page 3.
- Comparing without `toLowerCase()` or `trim()`.
- Using `name.includes` without allowing for a `null` name from the API.

## Rubric (10 points)

| Area | Points | Intermediate bar | Senior bar |
| --- | --- | --- | --- |
| Works: visible tests pass, search and paging in the browser | 4 | All visible tests pass | All visible and extra tests pass |
| Debounce: 300 ms, cleaned up | 2 | Debounce works | Reusable hook or similar, timer cleaned up |
| State design: derived rows, page kept in range | 2 | No stale copy after reload | Page clamped, nothing duplicated in state |
| Code quality: types, readable, no `any` | 1 | Typed and readable | Logic small enough to test on its own |
| Communication: commits or NOTES.md explain trade-offs | 1 | Clear enough to follow | Trade-offs named, such as client versus server paging |

A pass is 6 or more for intermediate and 8 or more for senior.
