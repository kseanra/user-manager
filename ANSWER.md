# A-06 Per-client rate limiting for writes — model answer

This branch is one good solution. Compare it with the task branch to see the whole change:
`git diff practical/api-06-per-client-rate-limiting answer/api-06-per-client-rate-limiting`.

## What changed

| File | Change |
| --- | --- |
| `RateLimiting/WriteRateLimitOptions.cs` | Options bound from `RateLimiting:Writes`, defaults 5 and 60 |
| `RateLimiting/RateLimitingExtensions.cs` | `AddWriteRateLimiting()`: validated options, a partitioned fixed-window `writes` policy, and `OnRejected` writing `Retry-After` and a 429 `ProblemDetails` |
| `Program.cs` | `builder.Services.AddWriteRateLimiting()` and `app.UseRateLimiter()` before `MapControllers` |
| `Controllers/UsersController.cs` | `[EnableRateLimiting("writes")]` on POST, PUT and DELETE, `[DisableRateLimiting]` on `healthy`, 429 in `[ProducesResponseType]` |
| `tests/UserManager.Tests/RateLimitingExtraTests.cs` | Extra edge-case tests used when reviewing |

## The policy

```csharp
limiter.AddPolicy(RateLimitPolicies.Writes, httpContext =>
{
    var settings = CurrentSettings(httpContext);              // IOptionsMonitor, read per request
    return RateLimitPartition.GetFixedWindowLimiter(PartitionKey(httpContext), _ => new FixedWindowRateLimiterOptions
    {
        PermitLimit = settings.PermitLimit,
        Window = TimeSpan.FromSeconds(settings.WindowSeconds),
        QueueLimit = 0,                                          // reject at once, don't hold requests
        AutoReplenishment = true,
    });
});

limiter.OnRejected = async (context, ct) =>
{
    var wait = context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter) ? retryAfter : window;
    http.Response.Headers.RetryAfter = Math.Max(1, (int)Math.Ceiling(wait.TotalSeconds)).ToString(CultureInfo.InvariantCulture);
    await Results.Problem(statusCode: 429, title: "Too many requests", ...).ExecuteAsync(http);
};
```

`RateLimitPartition` keeps one limiter per partition key, created on that client's first write,
so every client has its own window. Because the policy is attached only to the write actions,
reads never touch a limiter.

## Key decisions

1. **The framework's limiter, not a dictionary of counters.** It is thread-safe, handles window
   replenishment, exposes `Retry-After` metadata and plugs into endpoint metadata. A hand-written
   `ConcurrentDictionary<string, int>` usually races on increment-and-check and never resets
   correctly.
2. **One named policy on the write endpoints.** POST, PUT and DELETE share a budget, which
   matches "writes per client" and keeps the rule in one place. A global limiter would also slow
   reads.
3. **Partition by API key, then IP.** A blank header must not create a new, empty partition.
   Prefixing (`key:`, `ip:`) stops an API key that looks like an IP from sharing that IP's
   budget. In production the key must be authenticated (or use the authenticated client id or
   user id from the claims); otherwise a client can bypass the limit by sending a new random key
   with each request. Behind a proxy or load balancer, configure `ForwardedHeaders` or every
   anonymous client shares the proxy's IP.
4. **`Retry-After` from the lease.** The limiter knows when permits come back; hard-coding 60
   is wrong as soon as the settings change.
5. **No queue.** Queuing writes holds connections and threads and hides the problem from the
   client. Rejecting with 429 lets a well-behaved client back off.
6. **Validated options read at request time.** `ValidateOnStart` stops a bad deployment early,
   and reading `IOptionsMonitor` when a partition is created means configuration from any source
   (including the test host) is honoured.

## Fixed window or something else?

A fixed window allows a burst of up to twice the limit around a window boundary (5 at the end
of one window and 5 at the start of the next). A sliding window
(`GetSlidingWindowLimiter` with segments) smooths that, and a token bucket
(`GetTokenBucketLimiter`) allows short bursts with a steady refill rate, which suits APIs well.
All of them are in-memory per server: with several instances, use a shared store (Redis with an
atomic Lua script, as in the Redis rate-limiting question) or limit at the gateway (API Gateway
usage plans, a WAF rate rule, or YARP in front).

## Common mistakes

- `app.UseRateLimiter()` after `MapControllers`, or before routing in an app that calls
  `UseRouting` explicitly, so endpoint policies are never applied.
- One shared partition for everyone (`GetFixedWindowLimiter("all", ...)`), so one client blocks
  the rest.
- A global limiter that also limits `GET` and health checks, so load balancers mark the
  service as unhealthy under attack.
- 503 (the middleware's default rejection status) instead of 429, or no `Retry-After`.
- A plain-text or empty 429 body instead of `ProblemDetails`.
- Reading the settings once into local variables in `Program.cs`, ignoring the Options pattern
  and validation.
- Using the raw header value as the key without trimming, so `" "` gets its own budget.

## Rubric (10 points)

| Area | Points | Intermediate bar | Senior bar |
| --- | --- | --- | --- |
| Works: visible tests pass | 4 | Visible tests pass | Visible and extra tests pass |
| Limiter design: built-in middleware, per-client partitions, writes only | 2 | A working limit on writes | Named policy, sensible partition key, no queue, reads untouched |
| HTTP semantics: 429, `Retry-After` from metadata, `ProblemDetails` | 2 | 429 returned | Header computed from the lease, consistent problem body |
| Configuration: options with defaults and validation, tidy `Program.cs` | 1 | Values from config | Validated options read via `IOptionsMonitor`, extension method |
| Communication: commits or NOTES.md | 1 | Clear enough to follow | Discusses key spoofing, proxies, multi-server limits and algorithm choice |

A pass is 8 or more for senior.
