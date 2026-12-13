using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Configuration;

namespace UserManager.Tests;

// Task A-06. Each test builds its own API, so every test starts with fresh rate-limit windows.
// The five seed users are 1 John Smith, 2 Sarah Johnson, 3 Mike Davis, 4 Lisa Wilson, 5 David Brown.
// The default limit is 5 writes (POST, PUT, DELETE) per client per 60-second window.
public class RateLimitingTests
{
    internal const string ApiKeyHeader = "X-Api-Key";

    private static HttpClient NewClient() => new ApiFactory().CreateClient();

    /// <summary>An API with RateLimiting:Writes settings overridden through configuration.</summary>
    internal static HttpClient NewClient(int permitLimit, int windowSeconds) =>
        new ApiFactory()
            .WithWebHostBuilder(builder => builder.ConfigureAppConfiguration((_, config) =>
                config.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["RateLimiting:Writes:PermitLimit"] = permitLimit.ToString(),
                    ["RateLimiting:Writes:WindowSeconds"] = windowSeconds.ToString(),
                })))
            .CreateClient();

    internal static Task<HttpResponseMessage> SendAsync(HttpClient client, HttpMethod method, string url, object? body, string? apiKey)
    {
        var request = new HttpRequestMessage(method, url);
        if (body is not null) request.Content = JsonContent.Create(body);
        if (apiKey is not null) request.Headers.TryAddWithoutValidation(ApiKeyHeader, apiKey);
        return client.SendAsync(request);
    }

    internal static Task<HttpResponseMessage> PostUserAsync(HttpClient client, string name, string? apiKey) =>
        SendAsync(client, HttpMethod.Post, "/api/users", new { name }, apiKey);

    internal static async Task<int> CountUsersAsync(HttpClient client)
    {
        var users = await client.GetFromJsonAsync<List<UserDto>>("/api/users");
        return users!.Count;
    }

    [Fact]
    public async Task The_sixth_write_in_a_window_gets_429_with_Retry_After_and_problem_details()
    {
        var client = NewClient();
        for (var i = 1; i <= 5; i++)
        {
            var allowed = await PostUserAsync(client, $"User {i}", "client-a");
            Assert.True(allowed.IsSuccessStatusCode, $"Write {i} should be allowed, got {(int)allowed.StatusCode}");
        }

        var rejected = await PostUserAsync(client, "User 6", "client-a");

        Assert.Equal(HttpStatusCode.TooManyRequests, rejected.StatusCode);
        Assert.Equal("application/problem+json", rejected.Content.Headers.ContentType?.MediaType);
        var problem = await rejected.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(429, problem.GetProperty("status").GetInt32());

        var retryAfter = rejected.Headers.RetryAfter?.Delta;
        Assert.NotNull(retryAfter);
        Assert.InRange(retryAfter!.Value.TotalSeconds, 1.0, 60.0);
    }

    [Fact]
    public async Task A_rejected_write_changes_nothing_and_reads_are_not_limited()
    {
        var client = NewClient();
        for (var i = 1; i <= 7; i++)
        {
            await PostUserAsync(client, $"User {i}", "client-a");
        }

        // 5 seed users + the 5 writes that were allowed.
        Assert.Equal(10, await CountUsersAsync(client));

        for (var i = 0; i < 20; i++)
        {
            var read = await SendAsync(client, HttpMethod.Get, "/api/users", body: null, apiKey: "client-a");
            Assert.Equal(HttpStatusCode.OK, read.StatusCode);
        }
        var healthy = await SendAsync(client, HttpMethod.Get, "/api/users/healthy", body: null, apiKey: "client-a");
        Assert.Equal(HttpStatusCode.OK, healthy.StatusCode);

        // Confirm the client really is limited, so the reads above prove something.
        var write = await PostUserAsync(client, "One more", "client-a");
        Assert.Equal(HttpStatusCode.TooManyRequests, write.StatusCode);
    }

    [Fact]
    public async Task Each_api_key_has_its_own_budget()
    {
        var client = NewClient();
        for (var i = 1; i <= 6; i++)
        {
            await PostUserAsync(client, $"A {i}", "client-a");
        }
        Assert.Equal(HttpStatusCode.TooManyRequests, (await PostUserAsync(client, "A 7", "client-a")).StatusCode);

        var otherClient = await PostUserAsync(client, "B 1", "client-b");

        Assert.True(otherClient.IsSuccessStatusCode, $"client-b should be allowed, got {(int)otherClient.StatusCode}");
    }

    [Fact]
    public async Task Post_put_and_delete_share_one_budget()
    {
        var client = NewClient();
        const string key = "client-a";

        Assert.True((await PostUserAsync(client, "New 1", key)).IsSuccessStatusCode);
        Assert.True((await PostUserAsync(client, "New 2", key)).IsSuccessStatusCode);
        Assert.True((await SendAsync(client, HttpMethod.Put, "/api/users", new { id = 1, name = "John S." }, key)).IsSuccessStatusCode);
        Assert.True((await SendAsync(client, HttpMethod.Put, "/api/users", new { id = 2, name = "Sarah J." }, key)).IsSuccessStatusCode);
        Assert.True((await SendAsync(client, HttpMethod.Delete, "/api/users?id=5", null, key)).IsSuccessStatusCode);

        var sixth = await SendAsync(client, HttpMethod.Delete, "/api/users?id=4", null, key);

        Assert.Equal(HttpStatusCode.TooManyRequests, sixth.StatusCode);
        var users = await client.GetFromJsonAsync<List<UserDto>>("/api/users");
        Assert.Contains(users!, u => u.Id == 4); // the rejected delete didn't run
    }

    [Fact]
    public async Task The_limit_comes_from_configuration()
    {
        var client = NewClient(permitLimit: 2, windowSeconds: 30);

        Assert.True((await PostUserAsync(client, "One", "client-a")).IsSuccessStatusCode);
        Assert.True((await PostUserAsync(client, "Two", "client-a")).IsSuccessStatusCode);
        var third = await PostUserAsync(client, "Three", "client-a");

        Assert.Equal(HttpStatusCode.TooManyRequests, third.StatusCode);
        Assert.InRange(third.Headers.RetryAfter!.Delta!.Value.TotalSeconds, 1.0, 30.0);
    }
}
