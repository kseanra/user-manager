namespace user_manager.Services;

/// <summary>Header names used by idempotent endpoints.</summary>
public static class IdempotencyHeaders
{
    public const string Key = "Idempotency-Key";
    public const string Replayed = "Idempotency-Replayed";
}

/// <summary>What a request returned, kept so a retry can get exactly the same answer.</summary>
public sealed record StoredResponse(int StatusCode, string? Location, object? Body);

public enum IdempotencyOutcome
{
    /// <summary>The key is new (or expired): the caller now owns it and must Complete or Release it.</summary>
    Started,
    /// <summary>The key was used before with the same request: answer with the stored response.</summary>
    Replay,
    /// <summary>Another request with this key is still running.</summary>
    InFlight,
    /// <summary>The key was used before with a different request.</summary>
    Mismatch,
}

public readonly record struct IdempotencyClaim(IdempotencyOutcome Outcome, StoredResponse? Response = null);

public interface IIdempotencyStore
{
    /// <summary>Atomically claims the key, or reports why it can't be claimed.</summary>
    IdempotencyClaim TryBegin(string key, string fingerprint);

    /// <summary>Stores the response for a key claimed with <see cref="TryBegin"/>.</summary>
    void Complete(string key, StoredResponse response);

    /// <summary>Forgets a claimed key without a response, so the client can retry.</summary>
    void Release(string key);
}

/// <summary>
/// Keys and responses in memory, for one server. Every method takes the same lock, so the check
/// and the claim in <see cref="TryBegin"/> are one step.
/// </summary>
public sealed class InMemoryIdempotencyStore : IIdempotencyStore
{
    public static readonly TimeSpan Lifetime = TimeSpan.FromHours(24);
    private static readonly TimeSpan SweepInterval = TimeSpan.FromMinutes(10);

    private readonly object _gate = new();
    private readonly Dictionary<string, Entry> _entries = new(StringComparer.Ordinal);
    private readonly TimeProvider _clock;
    private DateTimeOffset _nextSweep;

    public InMemoryIdempotencyStore(TimeProvider clock)
    {
        _clock = clock;
        _nextSweep = clock.GetUtcNow() + SweepInterval;
    }

    public IdempotencyClaim TryBegin(string key, string fingerprint)
    {
        lock (_gate)
        {
            var now = _clock.GetUtcNow();
            SweepIfDue(now);

            if (_entries.TryGetValue(key, out var entry) && entry.ExpiresAt > now)
            {
                if (!string.Equals(entry.Fingerprint, fingerprint, StringComparison.Ordinal))
                {
                    return new IdempotencyClaim(IdempotencyOutcome.Mismatch);
                }

                return entry.Response is null
                    ? new IdempotencyClaim(IdempotencyOutcome.InFlight)
                    : new IdempotencyClaim(IdempotencyOutcome.Replay, entry.Response);
            }

            // New or expired: claim it. The 24 hours count from first use.
            _entries[key] = new Entry(fingerprint, now + Lifetime);
            return new IdempotencyClaim(IdempotencyOutcome.Started);
        }
    }

    public void Complete(string key, StoredResponse response)
    {
        lock (_gate)
        {
            if (_entries.TryGetValue(key, out var entry))
            {
                entry.Response = response;
            }
        }
    }

    public void Release(string key)
    {
        lock (_gate)
        {
            _entries.Remove(key);
        }
    }

    /// <summary>Drops expired keys now and then, so the dictionary doesn't grow forever.</summary>
    private void SweepIfDue(DateTimeOffset now)
    {
        if (now < _nextSweep) return;

        foreach (var expired in _entries.Where(e => e.Value.ExpiresAt <= now).Select(e => e.Key).ToList())
        {
            _entries.Remove(expired);
        }
        _nextSweep = now + SweepInterval;
    }

    private sealed class Entry
    {
        public Entry(string fingerprint, DateTimeOffset expiresAt)
        {
            Fingerprint = fingerprint;
            ExpiresAt = expiresAt;
        }

        public string Fingerprint { get; }
        public DateTimeOffset ExpiresAt { get; }
        public StoredResponse? Response { get; set; }
    }
}
