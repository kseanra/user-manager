# R-03 Optimistic delete and rename with rollback — model answer

This branch is one good solution. Compare it with the task branch to see the whole change:
`git diff practical/react-03-optimistic-delete-and-rename answer/react-03-optimistic-delete-and-rename`.

## What changed

| File | Change |
| --- | --- |
| `frontend/src/components/optimisticUsers.ts` | Small pure helpers: remove a user, restore one in its old position, rename one (optionally only if the name is still the value we set) |
| `frontend/src/components/UserManagement.tsx` | Optimistic `handleDeleteUser` and `renameUser`, a `savingIds` set for busy rows, a ref with each user's position from the last server load |
| `frontend/src/components/UserManagement.optimistic.extra.test.tsx` | Extra edge-case tests used when reviewing |

## The approach

```tsx
const handleDeleteUser = async (user: User) => {
  if (!window.confirm(`Are you sure you want to delete ${user.name}?`)) return;

  setUsers((prev) => withoutUser(prev, user.id));               // 1. change the UI now
  try {
    await userService.deleteUser(user.id);                       // 2. tell the server
  } catch (err) {
    setUsers((prev) => withRestoredUser(prev, user, positions.current)); // 3. undo only this
    setError(`Couldn't delete ${user.name}. They have been restored.`);
  }
};
```

Rename follows the same three steps. On failure it calls
`withName(prev, id, before.name, newName)`: put the old name back **only if the row still shows
the name this request set**, so it never overwrites a newer value.

## Key decisions

1. **Functional updates, not snapshots.** The tempting rollback is
   `const snapshot = users; ... catch { setUsers(snapshot) }`. With two changes in flight, the
   first failure restores a list from before the second change, so a successful delete comes
   back from the dead. Every update here is `setUsers(prev => ...)` and touches one user only.
2. **Keep the position, not the index.** The index a row had when it was deleted is wrong once
   another row above it is deleted too. `loadUsers` records each id's position in the server's
   list (`positions` ref); a restored row goes in front of the first row that came after it.
   Sorting by id would also work for this API, but would break as soon as the list has another
   order.
3. **No reload on success.** Reloading after each change brings back the "Loading users..." flash
   and races with other in-flight changes. The optimistic state is already right; for a rename,
   the server's answer replaces it when there is one.
4. **Busy rows.** `savingIds` marks a row with `aria-busy` and disables its buttons while its
   rename is saved. That stops a second rename of the same user racing the first, which would
   make "which name wins" depend on response order.
5. **Handle the empty body.** Today's `PUT /api/users` answers 200 with no body, so
   `updateUser` resolves with `''`. The code only trusts a response that is a user with the
   right id.
6. **Add stays pessimistic.** A new user needs its id from the server; faking one (negative ids,
   temporary keys) is more code than the task is worth.

Alternatives worth naming in an interview: React 19's `useOptimistic` (the optimistic value is
dropped automatically when the transition ends, so rollback is free, but you still need the
error message and the real state update), or TanStack Query's `onMutate` / `onError` /
`onSettled` with a cache snapshot per mutation.

## Common mistakes

- Restoring a snapshot of the whole list, which undoes other changes (see the extra tests).
- Restoring the row at the end of the table, or at a stale index.
- Calling `loadUsers()` after a successful change, so the page still flashes.
- Closing the dialog only after the save finishes, so rename doesn't feel instant.
- A generic "Failed to delete user" message that doesn't say who, or that the row was restored.
- Forgetting that `confirm` can be cancelled, or removing the row before asking.
- Assuming `updateUser` returns a user, then rendering `undefined` as the name.

## Rubric (10 points)

| Area | Points | Intermediate bar | Senior bar |
| --- | --- | --- | --- |
| Works: visible tests pass, the page behaves as described | 4 | Visible tests pass | Visible and extra tests pass |
| Rollback correctness: only the failed change is undone, position kept | 2 | Single failures roll back | Overlapping changes handled with functional updates |
| UX and accessibility: instant feedback, clear messages, busy rows | 2 | Instant update and an error | Specific messages, `aria-busy`, disabled buttons |
| Design: small helpers or a hook, no duplicated state | 1 | Readable handlers | Pure helpers or a hook that can be unit tested |
| Communication: commits or NOTES.md explain trade-offs | 1 | Clear enough to follow | Names alternatives such as `useOptimistic` or TanStack Query |

A pass is 8 or more for senior.
