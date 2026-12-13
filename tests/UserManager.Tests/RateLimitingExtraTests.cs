using System.Net;
using static UserManager.Tests.RateLimitingTests;

namespace UserManager.Tests;

// Task A-06: extra edge cases used when reviewing.
public class RateLimitingExtraTests
{
    private static HttpClient NewClient() => new ApiFactory().CreateClient();

    [Fact]
    public async Task Requests_without_a_key_share_a_budget_separate_from_keyed_clients()
    {
        var client = NewClient();
        for (var i = 1; i <= 5; i++)
        {
            Assert.True((await PostUserAsync(client, $"Anon {i}", apiKey: null)).IsSuccessStatusCode);
        }

        Assert.Equal(HttpStatusCode.TooManyRequests, (await PostUserAsync(client, "Anon 6", apiKey: null)).StatusCode);
        Assert.True((await PostUserAsync(client, "Keyed", "client-a")).IsSuccessStatusCode);
    }

    [Fact]
    public async Task A_blank_key_does_not_get_a_fresh_budget()
    {
        var client = NewClient();
        for (var i = 1; i <= 5; i++)
        {
            await PostUserAsync(client, $"Anon {i}", apiKey: null);
        }

        var blank = await PostUserAsync(client, "Blank", "   ");

        Assert.Equal(HttpStatusCode.TooManyRequests, blank.StatusCode);
    }

    [Fact]
    public async Task The_budget_comes_back_when_the_window_ends()
    {
        var client = RateLimitingTests.NewClient(permitLimit: 1, windowSeconds: 1);
        Assert.True((await PostUserAsync(client, "One", "client-a")).IsSuccessStatusCode);
        Assert.Equal(HttpStatusCode.TooManyRequests, (await PostUserAsync(client, "Two", "client-a")).StatusCode);

        await Task.Delay(TimeSpan.FromMilliseconds(1600));

        Assert.True((await PostUserAsync(client, "Three", "client-a")).IsSuccessStatusCode);
    }

    [Fact]
    public void Invalid_settings_stop_the_app_at_startup()
    {
        Assert.ThrowsAny<Exception>(() => RateLimitingTests.NewClient(permitLimit: 0, windowSeconds: 60));
    }

    [Fact]
    public async Task Parallel_writes_never_exceed_the_limit()
    {
        var client = NewClient();

        var responses = await Task.WhenAll(Enumerable.Range(0, 20)
            .Select(i => Task.Run(() => SendAsync(client, HttpMethod.Put, "/api/users", new { id = 1, name = $"Name {i}" }, "client-a"))));

        Assert.Equal(5, responses.Count(r => r.IsSuccessStatusCode));
        Assert.Equal(15, responses.Count(r => r.StatusCode == HttpStatusCode.TooManyRequests));
    }
}
