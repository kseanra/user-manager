# A-05 Idempotent create with an Idempotency-Key header

| Category | Level | Time |
| --- | --- | --- |
| ASP.NET Core Web API | Senior | 60 minutes |

## Context

The mobile team reports duplicate users. Their app sends `POST /api/users`, the network drops
before the answer arrives, and the app sends the same request again. The first request had
already succeeded, so the user now exists twice.

Make user creation **idempotent** the way payment APIs do it: the client sends an
`Idempotency-Key` header with a unique value (usually a GUID) and sends the same key again when
it retries. The API runs the request once and answers every repeat with the **same response**.

`POST /api/users` in `Controllers/UsersController.cs` now takes a `CreateUserRequest` and answers
**201 Created** with the user and a `Location` header. The users live in memory in
`Repositories/UserRepository.cs`, registered as a **singleton**, so requests run against it in
parallel. Read `PRACTICAL.md` for how to run the API and the tests.

## Requirements

- [ ] **No key, no change.** Without an `Idempotency-Key` header, every POST creates a user, as
      today.
- [ ] **Valid keys.** A key is 1 to 100 visible ASCII characters with no spaces. Anything else
      answers **400** `ProblemDetails` and creates nothing.
- [ ] **First use.** The request runs normally, and its response (status code, `Location` and
      body) is stored under the key.
- [ ] **Replay.** The same key with the same request body answers with the **stored** response:
      same status, same `Location`, same body, plus the header `Idempotency-Replayed: true`. No new
      user is created. The stored body is what the first request returned, even if the user has
      changed since.
- [ ] **Misuse.** The same key with a **different** body answers **422 Unprocessable Entity**
      `ProblemDetails` and creates nothing.
- [ ] **In flight.** While the first request with a key is still running, another request with
      that key must not run too. Answer it with **409 Conflict** `ProblemDetails` (with a
      `Retry-After` header) or make it wait for the first and replay its result. When several
      requests with the same key arrive at the same moment, **exactly one user** is created.
- [ ] **Expiry.** Keys are remembered for **24 hours** from first use, then forgotten (the same
      key then creates a new user). Take the time from a `TimeProvider` registered in dependency
      injection, so the tests can replace the clock.
- [ ] **Failures.** If creating the user throws, don't store anything: release the key so the
      client can retry.
- [ ] **Swagger.** The action declares its responses (`[ProducesResponseType]`).

## Acceptance criteria

- `dotnet test` passes, including the new tests in
  `tests/UserManager.Tests/IdempotencyTests.cs`. They fail until you finish the task.
- The existing tests keep passing, and the React app can still add users.
- No new NuGet packages.

## Run the tests

```powershell
dotnet test
```

## Out of scope

- A database or Redis for the stored responses (in your notes, say how you would do it with a
  unique index or `SET NX` so several servers share the keys).
- Idempotency for `PUT` and `DELETE` (say in your notes why they need it less).
- Scoping keys per client or per user, and request size limits.

## What we look at

Correct status codes first, then: a claim on the key that is genuinely atomic (not a check, then
a separate write); a store that is safe for parallel requests and does not grow forever; a
request fingerprint that is cheap and stable; time from `TimeProvider` rather than
`DateTime.UtcNow`; and keeping the idempotency logic out of the way of the action's own code,
for example in a small service or a filter. A short `NOTES.md` with any trade-offs you made is
welcome.
