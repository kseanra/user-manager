using System.Net;
using System.Net.Http.Json;
using static UserManager.Tests.IdempotencyTests;

namespace UserManager.Tests;

// Task A-05: extra edge cases used when reviewing.
public class IdempotencyExtraTests
{
    private static HttpClient NewClient() => new ApiFactory().CreateClient();

    [Fact]
    public async Task Without_a_key_every_post_creates_a_user()
    {
        var client = NewClient();

        var first = await PostAsync(client, "Anna Lee", key: null);
        var second = await PostAsync(client, "Anna Lee", key: null);

        Assert.Equal(HttpStatusCode.Created, first.StatusCode);
        Assert.Equal(HttpStatusCode.Created, second.StatusCode);
        Assert.NotEqual(first.Headers.Location, second.Headers.Location);
        Assert.Equal(7, await CountUsersAsync(client));
    }

    [Fact]
    public async Task Different_keys_create_different_users()
    {
        var client = NewClient();

        await PostAsync(client, "Anna Lee", "key-1");
        var second = await PostAsync(client, "Anna Lee", "key-2");

        Assert.Equal(HttpStatusCode.Created, second.StatusCode);
        Assert.False(IsReplay(second));
        Assert.Equal(7, await CountUsersAsync(client));
    }

    [Fact]
    public async Task Keys_are_case_sensitive()
    {
        var client = NewClient();

        await PostAsync(client, "Anna Lee", "abc");
        var other = await PostAsync(client, "Anna Lee", "ABC");

        Assert.False(IsReplay(other));
        Assert.Equal(7, await CountUsersAsync(client));
    }

    [Fact]
    public async Task A_replay_returns_the_original_body_even_after_the_user_changes()
    {
        var client = NewClient();
        var key = Guid.NewGuid().ToString();
        var first = await PostAsync(client, "Anna Lee", key);
        var created = await first.Content.ReadFromJsonAsync<UserDto>();

        var rename = await client.PutAsJsonAsync("/api/users", new { id = created!.Id, name = "Renamed" });
        Assert.True(rename.IsSuccessStatusCode);

        var replay = await PostAsync(client, "Anna Lee", key);
        Assert.True(IsReplay(replay));
        Assert.Equal(new UserDto(created.Id, "Anna Lee"), await replay.Content.ReadFromJsonAsync<UserDto>());
    }

    [Fact]
    public async Task A_rejected_mismatch_does_not_spoil_the_original_key()
    {
        var client = NewClient();
        var key = Guid.NewGuid().ToString();
        await PostAsync(client, "Anna Lee", key);

        var mismatch = await PostAsync(client, "Someone Else", key);
        var replay = await PostAsync(client, "Anna Lee", key);

        Assert.Equal(HttpStatusCode.UnprocessableEntity, mismatch.StatusCode);
        Assert.True(IsReplay(replay));
        Assert.Equal(6, await CountUsersAsync(client));
    }

    [Fact]
    public async Task A_conflict_while_in_flight_carries_Retry_After()
    {
        // Hard to hold a request open from outside, so check the contract when it happens:
        // any 409 from a burst must say when to retry.
        var client = NewClient();
        var key = Guid.NewGuid().ToString();

        var responses = await Task.WhenAll(Enumerable.Range(0, 20).Select(_ => Task.Run(() => PostAsync(client, "Anna Lee", key))));

        foreach (var conflict in responses.Where(r => r.StatusCode == HttpStatusCode.Conflict))
        {
            Assert.NotNull(conflict.Headers.RetryAfter);
            Assert.Equal("application/problem+json", conflict.Content.Headers.ContentType?.MediaType);
        }
        Assert.Equal(6, await CountUsersAsync(client));
    }
}
