# R-03 Optimistic delete and rename with rollback

| Category | Level | Time |
| --- | --- | --- |
| React | Senior | 60 minutes |

## Context

On the Users page (`frontend/src/components/UserManagement.tsx`), Delete and Edit wait for the
API and then reload the whole list. While the list reloads, the table is replaced by
"Loading users...", so every change makes the page flash, and on a slow connection nothing
seems to happen for a second or two.

Product wants Delete and Edit to feel instant: the table changes as soon as the user acts, and
if the API call fails the change is undone and the user is told. The edit and delete icon
buttons now have accessible names (`Edit John Smith`, `Delete John Smith`), which the tests use.
Do this work in the browser: the API stays as it is.

Read `PRACTICAL.md` for how to run the API, the React app and the tests.

## Requirements

- [ ] **Optimistic delete.** After the user confirms, the row disappears at once, before the API
      answers. A successful delete does not reload the list.
- [ ] **Delete rollback.** If the delete fails, the row comes back **in the position it had
      before**, and an error appears that starts with `Couldn't delete <name>` (for example
      `Couldn't delete Sarah Johnson. They have been restored.`).
- [ ] **Optimistic rename.** Submitting the Edit dialog closes it at once and the table shows the
      new name straight away. A successful save does not reload the list. If the API returns the
      saved user, show what it returned.
- [ ] **Rename rollback.** If the save fails, the old name comes back and an error appears that
      starts with `Couldn't rename <old name>`.
- [ ] **Overlapping changes.** Several changes can be in flight at once. A failure rolls back
      **only the change that failed**: it must not undo another delete or rename that happened
      meanwhile, and it must not bring back rows deleted since.
- [ ] **Pending state.** While a rename is being saved, mark its row as busy (`aria-busy="true"`
      on the row) and disable that row's Edit and Delete buttons, so the same user can't be
      changed twice at once.
- [ ] **Add stays as it is.** Creating a user needs the id from the server, so Add can keep
      reloading the list.

## Acceptance criteria

- `npm test -- --watchAll=false` (in `frontend`) passes, including the new tests in
  `frontend/src/components/UserManagement.optimistic.test.tsx`. They fail until you finish the
  task.
- The existing tests keep passing, and `npm run build` succeeds with no TypeScript errors.
- No new npm packages. (You may write small helpers or a custom hook.)

## Run the tests

```powershell
cd frontend
npm install
npm test -- --watchAll=false
npm run build
```

## Out of scope

- Optimistic Add, undo buttons, retry queues, offline support.
- Changing the API. (`PUT /api/users` currently answers with an empty body: handle that too.)

## What we look at

Correct behaviour first, then: rollback that uses functional state updates rather than restoring
a snapshot of the whole list taken before the request; how you keep a restored row's position;
clear, specific error messages; and readable code, for example a small hook or helper rather than one long handler. A short
`NOTES.md` with any trade-offs you made is welcome.
