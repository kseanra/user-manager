# A-04 Optimistic concurrency with ETags and If-Match

| Category | Level | Time |
| --- | --- | --- |
| ASP.NET Core Web API | Senior | 60 minutes |

## Context

Two admins open the same user, both change the name, and both press Save. Today the second save
silently overwrites the first, and nobody finds out. Support has asked for "last write wins" to
stop.

Add **optimistic concurrency** to the users API using standard HTTP: an `ETag` on reads and a
conditional update with `If-Match`. Use a version number that changes on every write; no locks
are held between a read and a write.

`UsersController` (in `Controllers/UsersController.cs`) has `GET /api/users/{id}`, which answers
200 with an empty body when the user doesn't exist, and `PUT /api/users`, which takes the whole
`User` in the body. The React app still uses that `PUT /api/users`, so **keep it working**. The
users live in memory in `Repositories/UserRepository.cs`, registered as a **singleton**, so
requests run against it in parallel. Read `PRACTICAL.md` for how to run the API and the tests.

## Requirements

- [ ] **Versions.** Each user has a version that changes on **every** write, through any
      endpoint (including the old `PUT /api/users`).
- [ ] **Read.** `GET /api/users/{id}` answers **200** with the user and a **strong** `ETag`
      header derived from the version (for example `"3"`), or **404** `ProblemDetails` when no
      user has that id.
- [ ] **Not modified.** If the request's `If-None-Match` matches the current ETag, answer **304**
      with the ETag and no body.
- [ ] **Conditional update.** Add `PUT /api/users/{id}` with a `{ "name": "..." }` body (the route
      id is the one that counts):
  - no `If-Match` header: **428 Precondition Required**, `ProblemDetails`, nothing changes;
  - `If-Match` doesn't match the current ETag: **412 Precondition Failed**, `ProblemDetails`,
    nothing changes;
  - it matches (or is `*`): **200** with the updated user and its **new** `ETag`;
  - no user has that id: **404**, whatever the headers say.
- [ ] **Atomic.** The version check and the write happen as one step. When several requests
      send the same ETag at the same moment, **exactly one** succeeds and the rest get 412.
- [ ] **Swagger.** The new and changed actions declare their responses (`[ProducesResponseType]`).

## Acceptance criteria

- `dotnet test` passes, including the new tests in
  `tests/UserManager.Tests/ConcurrencyTests.cs`. They fail until you finish the task.
- The existing tests keep passing, and the React app can still list and edit users.
- No new NuGet packages.

## Run the tests

```powershell
dotnet test
```

## Out of scope

- Conditional `DELETE`, weak ETags for whole collections, output caching.
- A database. (In your notes, say how you would do it with SQL Server `rowversion` and EF Core.)
- Changing the React app.

## What we look at

Correct status codes first, then: a version check that is genuinely atomic with the write (not a
read, a compare, then a separate write); the repository being safe to use from parallel requests;
ETag parsing and comparison done with the framework's header types rather than string
concatenation; consistent `ProblemDetails`; and small, readable actions. A short `NOTES.md` with
any trade-offs you made is welcome.
