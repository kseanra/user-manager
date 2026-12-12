# R-02 Search and pagination on the users table

| Category | Level | Time |
| --- | --- | --- |
| React | Intermediate | 60 minutes |

## Context

The Users page (`frontend/src/components/UserManagement.tsx`) shows every user in one table.
A **Search by name** box and an MUI `TablePagination` bar have been added to the page, but
neither does anything yet. Do this work in the browser: the API stays as it is.

Read `PRACTICAL.md` for how to run the API, the React app and the tests.

## Requirements

1. **Search.** Typing in **Search by name** filters the table to users whose name contains the
   text, ignoring case and spaces at the start and end. Filter **300 ms after the user stops
   typing** (debounce), not on every key press.
2. **Paging.** Show **5** rows per page by default, with a choice of 5 or 10. The pagination bar
   shows the right count for the filtered list (for example `1–2 of 2`), and next and previous
   move between pages.
3. **Reset.** Changing the search text, or the rows per page, goes back to the first page.
4. **Empty states.** With no users at all, keep today's message. When users exist but none match
   the search, show **"No users match your search."**
5. **Keep it working.** Add, Edit and Delete still work, and the filter and page are kept after
   one of them reloads the list. If a delete empties the last page, move back one page.

## Acceptance criteria

- `npm test -- --watchAll=false` (in `frontend`) passes, including the new tests in
  `UserManagement.search.test.tsx`. They fail until you finish the task.
- `npm run build` succeeds with no TypeScript errors.

## Out of scope

- Searching or paging on the server (that is task A-03).
- Sorting.

## What we look at

Correct behaviour first, then: whether the filtered and paged rows are derived from state
instead of copied into more state; a debounce that is cleaned up properly; keeping the page in
range; and readable code. A short `NOTES.md` with any trade-offs you made is welcome.
