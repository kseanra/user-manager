# A-05 Idempotent create with an Idempotency-Key header — model answer

This branch is one good solution. Compare it with the task branch to see the whole change:
`git diff practical/api-05-idempotent-create answer/api-05-idempotent-create`.

## What changed

| File | Change |
| --- | --- |
| `Services/IdempotencyStore.cs` | `IIdempotencyStore` with `TryBegin` / `Complete` / `Release`, and an in-memory implementation: one lock, entries that expire 24 hours after first use (from `TimeProvider`), and a periodic sweep |
| `Controllers/UsersController.cs` | `POST /api/users` reads `[FromHeader(Name = "Idempotency-Key")]`, validates it, claims it, and answers 201 / replay / 400 / 409 / 422; the response is stored as status, `Location` and a **copy** of the user |
| `Program.cs` | Registers `TimeProvider.System` and the store as singletons |
| `tests/UserManager.Tests/IdempotencyExtraTests.cs` | Extra edge-case tests used when reviewing |

## The atomic step

```csharp
public IdempotencyClaim TryBegin(string key, string fingerprint)
{
    lock (_gate)
    {
        var now = _clock.GetUtcNow();
        if (_entries.TryGetValue(key, out var entry) && entry.ExpiresAt > now)
        {
            if (entry.Fingerprint != fingerprint) return new(IdempotencyOutcome.Mismatch);
            return entry.Response is null ? new(IdempotencyOutcome.InFlight)
                                          : new(IdempotencyOutcome.Replay, entry.Response);
        }
        _entries[key] = new Entry(fingerprint, now + Lifetime);   // claim: in flight, no response yet
        return new(IdempotencyOutcome.Started);
    }
}
```

The look-up and the claim happen under one lock, so of ten simultaneous requests exactly one
gets `Started` and creates the user; the others see an in-flight entry (409 with `Retry-After`)
or, once it has completed, the stored response. "Check whether the key exists, then create, then
store" without that claim lets every parallel request pass the check, which is what the parallel
test catches.

With several servers the same step is an atomic insert in shared storage: a row in an
`IdempotencyKeys` table with the key as primary key (a duplicate-key error means someone else
owns it), or Redis `SET idem:{key} <fingerprint> NX EX 86400`, followed by an update with the
response. Scope the key by client or user (`{clientId}:{key}`) so two customers can't collide.

## Key decisions

1. **Claim first, then work.** The key is claimed before the user is created, and released if
   creation throws, so a failure never leaves a key that blocks retries and never stores a 500.
2. **Store the response, not the entity.** The replay returns a copy of what the first request
   returned. Re-reading the user would give a different body after a rename, and a deleted user
   would turn a replay into an error.
3. **Fingerprint the request.** A SHA-256 of the serialised request model is cheap, fixed-size
   and catches a key reused for a different payload, which is a client bug the API should
   report (422) rather than silently replay.
4. **409 while in flight.** Waiting for the first request (with a timeout) is friendlier, but
   409 + `Retry-After` is simpler and honest. Either is fine if exactly one user is created.
5. **`TimeProvider` from DI.** Expiry is testable without waiting a day, and the store doesn't
   depend on the wall clock.
6. **Bounded memory.** Expired entries are swept every ten minutes. A real deployment would use
   the database or Redis TTLs instead.
7. **The `Idempotency-Replayed` header** tells clients and logs that nothing new happened.

## Why PUT and DELETE need it less

`PUT /api/users/{id}` with a full body and `DELETE /api/users/{id}` are idempotent by
definition: sending them twice leaves the same state (the second DELETE may answer 404, but
nothing extra happens). POST creates something new each time, so it needs the key.

## Not covered here

`UserRepository` itself is still a `List<T>` without locking, so parallel creates with
**different** keys can still race. A-04's answer shows the fix (one lock around every method);
in a real system the database does it.

## Common mistakes

- Checking `ContainsKey`, creating, then adding the key: not atomic, so parallel retries all
  create users.
- A `ConcurrentDictionary` with `GetOrAdd(key, _ => CreateUser())`: the factory can run more
  than once under contention, which creates duplicates.
- Storing the response only after success but not claiming the key first, or never releasing a
  claimed key after an exception.
- Replaying by re-reading the current user, or replaying without the `Location` header.
- Ignoring the body, so a reused key with a different name silently returns the old user.
- `DateTime.UtcNow` in the store, so expiry can't be tested; or a store that grows forever.
- Treating the key as case-insensitive, or accepting any length.

## Rubric (10 points)

| Area | Points | Intermediate bar | Senior bar |
| --- | --- | --- | --- |
| Works: visible tests pass | 4 | Visible tests pass | Visible and extra tests pass |
| Atomicity and concurrency | 2 | Sequential retries replay | One atomic claim; exactly one user under parallel requests; release on failure |
| HTTP semantics: 201 replay with `Location`, 400, 409 + `Retry-After`, 422, `ProblemDetails` | 2 | Right codes | Exact replay of the stored response, replay header, clear problem titles |
| Design: store abstraction, `TimeProvider`, bounded memory | 1 | Works in memory | Small service or filter, testable clock, expiry sweep |
| Communication: commits or NOTES.md | 1 | Clear enough to follow | Explains the database or Redis version and per-client key scoping |

A pass is 8 or more for senior.
