# A-06 Per-client rate limiting for writes

| Category | Level | Time |
| --- | --- | --- |
| ASP.NET Core Web API | Senior | 60 minutes |

## Context

A partner's integration went into a loop last night and sent thousands of `POST /api/users`
requests in a few minutes. Every other client slowed down, and the users list filled with
junk. We need a limit on **writes** per client, so one misbehaving client can't hurt the rest,
while reads stay fast and unlimited.

Use ASP.NET Core's **built-in rate limiting middleware** (`Microsoft.AspNetCore.RateLimiting`,
part of the shared framework, no package needed). Clients identify themselves with an
`X-Api-Key` header. `appsettings.json` already has a `RateLimiting:Writes` section with the
limits to use.

The write actions are in `Controllers/UsersController.cs`: `POST /api/users`, `PUT /api/users`
and `DELETE /api/users?id=...`. Read `PRACTICAL.md` for how to run the API and the tests.

## Requirements

- [ ] **One policy for writes.** POST, PUT and DELETE on `/api/users` share a rate limit policy
      named `writes`: a **fixed window** of `PermitLimit` requests per `WindowSeconds` (5 per 60
      seconds by default), with **no queue**: a request over the limit is rejected at once.
- [ ] **Per client.** Each client has its own budget. The partition key is the `X-Api-Key`
      header when it is present and not blank, otherwise the client's IP address.
- [ ] **Reads are free.** `GET` requests, including `GET /api/users/healthy`, are never limited.
- [ ] **Rejection.** A rejected request answers **429 Too Many Requests** with:
  - a `Retry-After` header in whole seconds (at least 1) until the client may try again, taken
    from the limiter (the lease metadata), not hard-coded;
  - a `ProblemDetails` body (`application/problem+json`) with `status` 429.
  The action does not run, so nothing changes.
- [ ] **Configuration.** Read `RateLimiting:Writes:PermitLimit` and
      `RateLimiting:Writes:WindowSeconds` through the Options pattern, with defaults of 5 and 60
      when they are missing. Settings supplied by the test host must take effect (the tests
      override them), and invalid values (zero or negative) must stop the app at startup.
- [ ] **Swagger.** The write actions declare the 429 response (`[ProducesResponseType]`).

## Acceptance criteria

- `dotnet test` passes, including the new tests in
  `tests/UserManager.Tests/RateLimitingTests.cs`. They fail until you finish the task.
- The existing tests keep passing, and the React app can still list, add, edit and delete users
  at a normal pace.
- No new NuGet packages.

## Run the tests

```powershell
dotnet test
```

## Out of scope

- Real authentication of API keys (treat the header as an identifier only, and say in your notes
  why that matters).
- Limits shared between several servers (say in your notes how you would do it, for example with
  Redis).
- A global limit or a concurrency limit.

## What we look at

Correct status codes and headers first, then: using the framework's limiter rather than a
hand-written counter; a partition key that can't be empty or shared by accident; `Retry-After`
calculated from the limiter; configuration through validated options; and a small, readable
`Program.cs` (for example the registration in an extension method). A short `NOTES.md` with any
trade-offs you made is welcome, such as fixed window versus sliding window or token bucket.
