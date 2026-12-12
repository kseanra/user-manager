using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace UserManager.Tests;

// Task A-04. Each test builds its own API so that changes in one test don't affect another.
// The five seed users are 1 John Smith, 2 Sarah Johnson, 3 Mike Davis, 4 Lisa Wilson, 5 David Brown.
public class ConcurrencyTests
{
    private static HttpClient NewClient() => new ApiFactory().CreateClient();

    /// <summary>GET /api/users/{id}, which must answer 200 with an ETag.</summary>
    internal static async Task<(UserDto User, EntityTagHeaderValue ETag)> GetWithETagAsync(HttpClient client, int id)
    {
        var response = await client.GetAsync($"/api/users/{id}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.NotNull(response.Headers.ETag);
        var user = await response.Content.ReadFromJsonAsync<UserDto>();
        return (user!, response.Headers.ETag!);
    }

    /// <summary>PUT /api/users/{id} with { name } and, when given, a raw If-Match header.</summary>
    internal static Task<HttpResponseMessage> PutAsync(HttpClient client, int id, string name, string? ifMatch)
    {
        var request = new HttpRequestMessage(HttpMethod.Put, $"/api/users/{id}")
        {
            Content = JsonContent.Create(new { name }),
        };
        if (ifMatch is not null) request.Headers.TryAddWithoutValidation("If-Match", ifMatch);
        return client.SendAsync(request);
    }

    [Fact]
    public async Task Get_returns_the_user_with_a_strong_etag()
    {
        var client = NewClient();

        var (user, etag) = await GetWithETagAsync(client, 1);

        Assert.Equal(new UserDto(1, "John Smith"), user);
        Assert.False(etag.IsWeak);
        Assert.StartsWith("\"", etag.Tag);
    }

    [Fact]
    public async Task Get_of_a_missing_user_returns_404_problem_details()
    {
        var client = NewClient();

        var response = await client.GetAsync("/api/users/999");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Get_with_the_current_etag_in_If_None_Match_returns_304()
    {
        var client = NewClient();
        var (_, etag) = await GetWithETagAsync(client, 2);

        var request = new HttpRequestMessage(HttpMethod.Get, "/api/users/2");
        request.Headers.IfNoneMatch.Add(etag);
        var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.NotModified, response.StatusCode);
        Assert.Equal(etag, response.Headers.ETag);
    }

    [Fact]
    public async Task Put_without_If_Match_returns_428()
    {
        var client = NewClient();

        var response = await PutAsync(client, 3, "Mike Dawson", ifMatch: null);

        Assert.Equal((HttpStatusCode)428, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal("Mike Davis", (await GetWithETagAsync(client, 3)).User.Name);
    }

    [Fact]
    public async Task Put_with_the_current_etag_returns_200_the_user_and_a_new_etag()
    {
        var client = NewClient();
        var (_, before) = await GetWithETagAsync(client, 3);

        var response = await PutAsync(client, 3, "Mike Dawson", before.ToString());

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(new UserDto(3, "Mike Dawson"), await response.Content.ReadFromJsonAsync<UserDto>());
        Assert.NotNull(response.Headers.ETag);
        Assert.NotEqual(before, response.Headers.ETag);

        var (after, current) = await GetWithETagAsync(client, 3);
        Assert.Equal("Mike Dawson", after.Name);
        Assert.Equal(response.Headers.ETag, current);
    }

    [Fact]
    public async Task Put_with_a_stale_etag_returns_412_and_keeps_the_other_change()
    {
        var client = NewClient();
        var (_, etag) = await GetWithETagAsync(client, 4);

        // Two people loaded the same version. The first save wins...
        Assert.Equal(HttpStatusCode.OK, (await PutAsync(client, 4, "Lisa Brown", etag.ToString())).StatusCode);
        // ...and the second must not overwrite it.
        var response = await PutAsync(client, 4, "Lisa Green", etag.ToString());

        Assert.Equal(HttpStatusCode.PreconditionFailed, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal("Lisa Brown", (await GetWithETagAsync(client, 4)).User.Name);
    }

    [Fact]
    public async Task Put_of_a_missing_user_returns_404()
    {
        var client = NewClient();

        var response = await PutAsync(client, 999, "Nobody", "\"1\"");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Of_ten_simultaneous_saves_with_the_same_etag_exactly_one_wins()
    {
        var client = NewClient();
        var (_, etag) = await GetWithETagAsync(client, 5);

        var responses = await Task.WhenAll(
            Enumerable.Range(1, 10).Select(i => PutAsync(client, 5, $"David Brown {i}", etag.ToString())));

        Assert.Equal(1, responses.Count(r => r.StatusCode == HttpStatusCode.OK));
        Assert.Equal(9, responses.Count(r => r.StatusCode == HttpStatusCode.PreconditionFailed));
    }

    [Fact]
    public async Task A_change_through_the_old_PUT_endpoint_also_changes_the_etag()
    {
        var client = NewClient();
        var (_, before) = await GetWithETagAsync(client, 1);

        // The React app still saves through PUT /api/users with { id, name } in the body.
        var legacy = await client.PutAsJsonAsync("/api/users", new { id = 1, name = "Jon Smith" });
        Assert.True(legacy.IsSuccessStatusCode);

        var (after, current) = await GetWithETagAsync(client, 1);
        Assert.Equal("Jon Smith", after.Name);
        Assert.NotEqual(before, current);
        Assert.Equal(HttpStatusCode.PreconditionFailed, (await PutAsync(client, 1, "John Smyth", before.ToString())).StatusCode);
    }
}
