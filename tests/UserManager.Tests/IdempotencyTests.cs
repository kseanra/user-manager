using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace UserManager.Tests;

// Task A-05. Each test builds its own API so that changes in one test don't affect another.
// The five seed users are 1 John Smith, 2 Sarah Johnson, 3 Mike Davis, 4 Lisa Wilson, 5 David Brown.
public class IdempotencyTests
{
    internal const string KeyHeader = "Idempotency-Key";
    internal const string ReplayedHeader = "Idempotency-Replayed";

    private static HttpClient NewClient() => new ApiFactory().CreateClient();

    /// <summary>An API whose TimeProvider is the given clock.</summary>
    internal static HttpClient NewClient(ManualTimeProvider clock) =>
        new ApiFactory()
            .WithWebHostBuilder(builder => builder.ConfigureTestServices(services => services.AddSingleton<TimeProvider>(clock)))
            .CreateClient();

    /// <summary>POST /api/users with { name } and, when given, an Idempotency-Key header.</summary>
    internal static Task<HttpResponseMessage> PostAsync(HttpClient client, string name, string? key)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/users")
        {
            Content = JsonContent.Create(new { name }),
        };
        if (key is not null) request.Headers.TryAddWithoutValidation(KeyHeader, key);
        return client.SendAsync(request);
    }

    internal static async Task<int> CountUsersAsync(HttpClient client)
    {
        var users = await client.GetFromJsonAsync<List<UserDto>>("/api/users");
        return users!.Count;
    }

    internal static bool IsReplay(HttpResponseMessage response) =>
        response.Headers.TryGetValues(ReplayedHeader, out var values) && values.Contains("true");

    [Fact]
    public async Task Repeating_a_key_replays_the_first_response_without_creating_again()
    {
        var client = NewClient();
        var key = Guid.NewGuid().ToString();

        var first = await PostAsync(client, "Anna Lee", key);
        var second = await PostAsync(client, "Anna Lee", key);

        Assert.Equal(HttpStatusCode.Created, first.StatusCode);
        Assert.False(IsReplay(first));

        Assert.Equal(HttpStatusCode.Created, second.StatusCode);
        Assert.True(IsReplay(second), "The replayed response must carry Idempotency-Replayed: true");
        Assert.Equal(first.Headers.Location, second.Headers.Location);
        Assert.Equal(await first.Content.ReadAsStringAsync(), await second.Content.ReadAsStringAsync());
        Assert.Equal(6, await CountUsersAsync(client));
    }

    [Fact]
    public async Task Reusing_a_key_with_a_different_body_returns_422_and_creates_nothing()
    {
        var client = NewClient();
        var key = Guid.NewGuid().ToString();
        await PostAsync(client, "Anna Lee", key);

        var response = await PostAsync(client, "Someone Else", key);

        Assert.Equal(HttpStatusCode.UnprocessableEntity, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal(6, await CountUsersAsync(client));
    }

    public static TheoryData<string> InvalidKeys => new() { "has space", new string('k', 101) };

    [Theory]
    [MemberData(nameof(InvalidKeys))]
    public async Task An_invalid_key_returns_400_and_creates_nothing(string key)
    {
        var client = NewClient();

        var response = await PostAsync(client, "Anna Lee", key);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal(5, await CountUsersAsync(client));
    }

    [Fact]
    public async Task Parallel_requests_with_the_same_key_create_exactly_one_user()
    {
        var client = NewClient();
        var key = Guid.NewGuid().ToString();

        var responses = await Task.WhenAll(Enumerable.Range(0, 10).Select(_ => Task.Run(() => PostAsync(client, "Anna Lee", key))));

        Assert.All(responses, r => Assert.Contains(r.StatusCode, new[] { HttpStatusCode.Created, HttpStatusCode.Conflict }));
        var created = responses.Where(r => r.StatusCode == HttpStatusCode.Created).ToList();
        Assert.NotEmpty(created);
        var ids = new HashSet<int>();
        foreach (var response in created)
        {
            ids.Add((await response.Content.ReadFromJsonAsync<UserDto>())!.Id);
        }
        Assert.Single(ids);
        Assert.Equal(6, await CountUsersAsync(client));
    }

    [Fact]
    public async Task A_key_is_remembered_for_24_hours_and_then_forgotten()
    {
        var clock = new ManualTimeProvider();
        var client = NewClient(clock);
        var key = Guid.NewGuid().ToString();
        var first = await PostAsync(client, "Anna Lee", key);
        var firstUser = await first.Content.ReadFromJsonAsync<UserDto>();

        clock.Advance(TimeSpan.FromHours(24) - TimeSpan.FromMinutes(1));
        var withinWindow = await PostAsync(client, "Anna Lee", key);
        Assert.True(IsReplay(withinWindow));

        clock.Advance(TimeSpan.FromMinutes(2));
        var afterWindow = await PostAsync(client, "Anna Lee", key);

        Assert.Equal(HttpStatusCode.Created, afterWindow.StatusCode);
        Assert.False(IsReplay(afterWindow));
        var secondUser = await afterWindow.Content.ReadFromJsonAsync<UserDto>();
        Assert.NotEqual(firstUser!.Id, secondUser!.Id);
        Assert.Equal(7, await CountUsersAsync(client));
    }
}

/// <summary>A TimeProvider the test moves by hand.</summary>
public sealed class ManualTimeProvider : TimeProvider
{
    private DateTimeOffset _now = new(2026, 1, 1, 9, 0, 0, TimeSpan.Zero);

    public override DateTimeOffset GetUtcNow() => _now;

    public void Advance(TimeSpan by) => _now += by;
}
