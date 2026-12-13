namespace user_manager.RateLimiting;

/// <summary>The "writes" limit, bound from RateLimiting:Writes in configuration.</summary>
public sealed class WriteRateLimitOptions
{
    public const string SectionName = "RateLimiting:Writes";

    /// <summary>Writes allowed per client in one window.</summary>
    public int PermitLimit { get; set; } = 5;

    /// <summary>Length of the fixed window, in seconds.</summary>
    public int WindowSeconds { get; set; } = 60;
}
