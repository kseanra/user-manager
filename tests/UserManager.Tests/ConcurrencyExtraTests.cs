using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using static UserManager.Tests.ConcurrencyTests;

namespace UserManager.Tests;

// Task A-04: extra edge-case tests used when reviewing.
public class ConcurrencyExtraTests
{
    private static HttpClient NewClient() => new ApiFactory().CreateClient();

    [Fact]
    public async Task If_Match_star_matches_any_version()
    {
        var client = NewClient();

        var response = await PutAsync(client, 2, "Sarah Jones", "*");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task A_weak_etag_never_matches_If_Match()
    {
        var client = NewClient();
        var (_, etag) = await GetWithETagAsync(client, 2);

        var response = await PutAsync(client, 2, "Sarah Jones", $"W/{etag.Tag}");

        Assert.Equal(HttpStatusCode.PreconditionFailed, response.StatusCode);
    }

    [Fact]
    public async Task One_matching_etag_in_a_list_is_enough()
    {
        var client = NewClient();
        var (_, etag) = await GetWithETagAsync(client, 2);

        var response = await PutAsync(client, 2, "Sarah Jones", $"\"999\", {etag.Tag}");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task A_stale_If_None_Match_returns_200_with_the_user()
    {
        var client = NewClient();
        var (_, etag) = await GetWithETagAsync(client, 3);
        Assert.Equal(HttpStatusCode.OK, (await PutAsync(client, 3, "Mike Dawson", etag.ToString())).StatusCode);

        var request = new HttpRequestMessage(HttpMethod.Get, "/api/users/3");
        request.Headers.IfNoneMatch.Add(etag);
        var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("Mike Dawson", (await response.Content.ReadFromJsonAsync<UserDto>())!.Name);
    }

    [Fact]
    public async Task The_412_answer_carries_the_current_etag()
    {
        var client = NewClient();
        var (_, stale) = await GetWithETagAsync(client, 4);
        var won = await PutAsync(client, 4, "Lisa Brown", stale.ToString());

        var lost = await PutAsync(client, 4, "Lisa Green", stale.ToString());

        Assert.Equal(HttpStatusCode.PreconditionFailed, lost.StatusCode);
        Assert.Equal(won.Headers.ETag, lost.Headers.ETag);
    }

    [Fact]
    public async Task An_invalid_name_returns_400_and_does_not_change_the_version()
    {
        var client = NewClient();
        var (_, etag) = await GetWithETagAsync(client, 5);

        var response = await PutAsync(client, 5, "", etag.ToString());

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(etag, (await GetWithETagAsync(client, 5)).ETag);
    }

    [Fact]
    public async Task The_route_id_wins_over_an_id_in_the_body()
    {
        var client = NewClient();
        var request = new HttpRequestMessage(HttpMethod.Put, "/api/users/2")
        {
            Content = JsonContent.Create(new { id = 3, name = "Sarah Jones" }),
        };
        request.Headers.TryAddWithoutValidation("If-Match", "*");

        var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("Sarah Jones", (await GetWithETagAsync(client, 2)).User.Name);
        Assert.Equal("Mike Davis", (await GetWithETagAsync(client, 3)).User.Name);
    }

    [Fact]
    public async Task A_new_user_gets_an_etag_and_the_version_is_not_in_the_body()
    {
        var client = NewClient();
        Assert.True((await client.PostAsJsonAsync("/api/users", new { name = "Grace Hopper", version = 42 })).IsSuccessStatusCode);

        var response = await client.GetAsync("/api/users/6");
        var json = await response.Content.ReadAsStringAsync();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.NotNull(response.Headers.ETag);
        Assert.DoesNotContain("version", json, StringComparison.OrdinalIgnoreCase);
    }
}
