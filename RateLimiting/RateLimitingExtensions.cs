using System.Globalization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;

namespace user_manager.RateLimiting;

public static class RateLimitPolicies
{
    /// <summary>POST, PUT and DELETE: a fixed window per client.</summary>
    public const string Writes = "writes";
}

public static class RateLimitingExtensions
{
    public const string ApiKeyHeader = "X-Api-Key";

    /// <summary>Registers the "writes" policy and a 429 ProblemDetails response with Retry-After.</summary>
    public static IServiceCollection AddWriteRateLimiting(this IServiceCollection services)
    {
        services.AddOptions<WriteRateLimitOptions>()
            .BindConfiguration(WriteRateLimitOptions.SectionName)
            .Validate(o => o.PermitLimit > 0, "RateLimiting:Writes:PermitLimit must be greater than 0.")
            .Validate(o => o.WindowSeconds > 0, "RateLimiting:Writes:WindowSeconds must be greater than 0.")
            .ValidateOnStart();

        services.AddRateLimiter(limiter =>
        {
            limiter.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

            limiter.AddPolicy(RateLimitPolicies.Writes, httpContext =>
            {
                // Read at request time (the limiter for a client is created on its first write and then
                // reused), so settings from any configuration source, including the test host, apply.
                var settings = CurrentSettings(httpContext);
                return RateLimitPartition.GetFixedWindowLimiter(PartitionKey(httpContext), _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = settings.PermitLimit,
                    Window = TimeSpan.FromSeconds(settings.WindowSeconds),
                    QueueLimit = 0,
                    AutoReplenishment = true,
                });
            });

            limiter.OnRejected = async (context, cancellationToken) =>
            {
                var http = context.HttpContext;

                var wait = context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter)
                    ? retryAfter
                    : TimeSpan.FromSeconds(CurrentSettings(http).WindowSeconds);
                var seconds = Math.Max(1, (int)Math.Ceiling(wait.TotalSeconds));
                http.Response.Headers.RetryAfter = seconds.ToString(CultureInfo.InvariantCulture);

                http.RequestServices.GetRequiredService<ILoggerFactory>()
                    .CreateLogger("RateLimiting")
                    .LogWarning("Write rate limit reached for {Partition} on {Method} {Path}",
                        PartitionKey(http), http.Request.Method, http.Request.Path);

                await Results.Problem(
                        statusCode: StatusCodes.Status429TooManyRequests,
                        title: "Too many requests",
                        detail: $"This client has used its write limit. Try again in {seconds} seconds.",
                        instance: http.Request.Path)
                    .ExecuteAsync(http);
            };
        });

        return services;
    }

    /// <summary>The X-Api-Key header when present and not blank, otherwise the client IP.</summary>
    internal static string PartitionKey(HttpContext httpContext)
    {
        var apiKey = httpContext.Request.Headers[ApiKeyHeader].ToString().Trim();
        if (apiKey.Length > 0) return "key:" + apiKey;

        var ip = httpContext.Connection.RemoteIpAddress;
        return ip is null ? "ip:unknown" : "ip:" + ip;
    }

    private static WriteRateLimitOptions CurrentSettings(HttpContext httpContext) =>
        httpContext.RequestServices.GetRequiredService<IOptionsMonitor<WriteRateLimitOptions>>().CurrentValue;
}
