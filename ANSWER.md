# A-04 Optimistic concurrency with ETags and If-Match — model answer

This branch is one good solution. Compare it with the task branch to see the whole change:
`git diff practical/api-04-etag-optimistic-concurrency answer/api-04-etag-optimistic-concurrency`.

## What changed

| File | Change |
| --- | --- |
| `Models/User.cs` | A `Version` (`long`, starts at 1), `[JsonIgnore]` so it travels only in the `ETag` header |
| `Repositories/IUserRepository.cs`, `UserRepository.cs` | One lock around every method, copies handed out, `TryUpdateName(id, name, versionMatches, out updated)` that checks and writes under the lock, and the old `UpdateUser` bumps the version |
| `Controllers/UsersController.cs` | `GET {id:int}` with `ETag`, 404 and 304; new `PUT {id:int}` with 428 / 412 / 200 / 404; `UpdateUserRequest` without an `Id` |
| `tests/UserManager.Tests/ConcurrencyExtraTests.cs` | Extra edge-case tests used when reviewing |

## The atomic step

```csharp
public UpdateOutcome TryUpdateName(int id, string name, Func<long, bool> versionMatches, out User? updated)
{
    lock (_gate)
    {
        updated = null;
        var user = Find(id);
        if (user is null) return UpdateOutcome.NotFound;
        if (!versionMatches(user.Version)) return UpdateOutcome.VersionMismatch;

        user.Name = name;
        user.Version++;
        updated = Copy(user);
        return UpdateOutcome.Updated;
    }
}
```

The controller passes the `If-Match` comparison in as `versionMatches`, so the check sees the
same version the write changes. Reading the user in the controller, comparing, then calling a
separate update is a race: ten parallel requests can all pass the check before any of them
writes, which is exactly what the "ten simultaneous saves" test does.

With SQL Server and EF Core the same step is a `rowversion` column marked `[Timestamp]` (or
`IsRowVersion()`): EF adds `WHERE Id = @id AND RowVersion = @original` to the `UPDATE`, and zero
rows affected throws `DbUpdateConcurrencyException`, which you map to 412. Set the original value
from the client's ETag (`Entry(user).Property(u => u.RowVersion).OriginalValue = ...`) so the
check uses what the client saw, not what this request happened to load.

## Key decisions

1. **Use HTTP's own vocabulary.** `ETag` on reads, `If-Match` on writes, 412 when it doesn't
   match, 428 when it's missing (RFC 6585). Any HTTP client or cache understands it, and it keeps
   the version out of the JSON contract.
2. **Strong ETags, compared with the framework's types.** `EntityTagHeaderValue` parses quoting,
   lists (`"1", "2"`), `*` and `W/` prefixes. `If-Match` uses the strong comparison, so a weak
   tag never matches; `If-None-Match` uses the weak one. Hand-written
   `Request.Headers["If-Match"] == $"\"{v}\""` breaks on all of those.
3. **A version number, not a hash of the content.** A counter is cheap and changes on every
   write, even one that sets the same name. A content hash would let A→B→A look unchanged.
4. **Make the repository thread-safe.** It is a singleton and `List<T>` is not safe for parallel
   writers. One lock is simple and enough here. Copies stop callers mutating stored users or
   serializing one while another request changes it.
5. **Every write bumps the version.** The old `PUT /api/users` stays for the React app, but it
   still changes the ETag, so a client holding an old ETag can't overwrite that change.
6. **404 before 428 and 412.** If the user doesn't exist, no precondition can be meaningful.
7. **Help the loser.** The 412 response carries the current `ETag`, so the client can reload and
   retry or show a merge screen.

## Common mistakes

- Check-then-write without a lock or a conditional update, so the parallel test lets several win.
- Unquoted ETags (`ETag: 3`), weak ETags for single resources, or string comparison of headers.
- Returning 409 Conflict for a failed precondition, or 400 for a missing `If-Match`.
- Forgetting the old `PUT /api/users`, so its changes don't move the ETag.
- Exposing `version` in the body and letting the client set it through over-posting.
- Locking around the controller's code but not the repository, so other endpoints still race.
- 304 responses without the `ETag` header.

## Rubric (10 points)

| Area | Points | Intermediate bar | Senior bar |
| --- | --- | --- | --- |
| Works: visible tests pass | 4 | Visible tests pass | Visible and extra tests pass |
| Atomicity and thread safety | 2 | Single requests behave | Check and write in one step; repository safe under parallel requests |
| HTTP semantics: ETag, 304, 412, 428, 404, ProblemDetails | 2 | Right codes | Strong/weak comparison, `*` and lists handled with framework types |
| Design: version not over-postable, old endpoint covered | 1 | Version stored | `[JsonIgnore]` or DTOs, every write bumps it |
| Communication: commits or NOTES.md | 1 | Clear enough to follow | Explains the `rowversion` / EF Core equivalent |

A pass is 8 or more for senior.
