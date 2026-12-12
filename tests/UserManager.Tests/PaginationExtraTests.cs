using System.Net.Http.Json;
using static UserManager.Tests.PaginationTests;

namespace UserManager.Tests;

// Task A-03: extra edge-case tests used when reviewing.
public class PaginationExtraTests
{
    private static HttpClient NewClient() => new ApiFactory().CreateClient();

    [Fact]
    public async Task A_cursor_used_with_another_sort_returns_400()
    {
        var client = NewClient();
        var first = await GetPageAsync(client, "sort=name&limit=2");

        var response = await client.GetAsync($"/api/users/page?sort=id&limit=2&{CursorParam(first.NextCursor)}");

        await AssertValidationErrorAsync(response, "cursor");
    }

    [Fact]
    public async Task A_cursor_used_with_another_name_filter_returns_400()
    {
        var client = NewClient();
        var first = await GetPageAsync(client, "name=o&limit=1");

        var response = await client.GetAsync($"/api/users/page?name=a&limit=1&{CursorParam(first.NextCursor)}");

        await AssertValidationErrorAsync(response, "cursor");
    }

    [Fact]
    public async Task The_name_filter_is_trimmed_and_kept_across_pages()
    {
        var client = NewClient();
        await AddUsersAsync(client, "Jason Bourne"); // id 6

        var first = await GetPageAsync(client, "name=%20%20SON%20&limit=2");
        var second = await GetPageAsync(client, $"name=%20%20SON%20&limit=2&{CursorParam(first.NextCursor)}");

        Assert.Equal(new[] { 2, 4 }, Ids(first));   // Sarah Johnson, Lisa Wilson
        Assert.Equal(new[] { 6 }, Ids(second));     // Jason Bourne
        Assert.Null(second.NextCursor);
    }

    [Fact]
    public async Task The_default_limit_is_20()
    {
        var client = NewClient();
        await AddUsersAsync(client, Enumerable.Range(1, 20).Select(i => $"Person {(char)('A' + i)}").ToArray());

        var page = await GetPageAsync(client, "");

        Assert.Equal(20, page.Items.Count);
        Assert.NotNull(page.NextCursor);
    }

    [Fact]
    public async Task The_cursor_is_url_safe()
    {
        var client = NewClient();

        var page = await GetPageAsync(client, "sort=-name&limit=1");

        Assert.Matches("^[A-Za-z0-9_-]+$", page.NextCursor!);
    }

    [Theory]
    [InlineData("sort=name", new[] { 5, 1, 4, 3, 2 })]   // David, John, Lisa, Mike, Sarah
    [InlineData("sort=-id", new[] { 5, 4, 3, 2, 1 })]
    [InlineData("sort=id", new[] { 1, 2, 3, 4, 5 })]
    public async Task Each_sort_orders_the_seed_users(string query, int[] expected)
    {
        var client = NewClient();

        var page = await GetPageAsync(client, query);

        Assert.Equal(expected, Ids(page));
    }

    [Fact]
    public async Task Names_sort_ignoring_case()
    {
        var client = NewClient();
        await AddUsersAsync(client, "adam ant"); // id 6, lower case

        var page = await GetPageAsync(client, "sort=name&limit=2");

        Assert.Equal(new[] { 6, 5 }, Ids(page)); // adam ant, David Brown
    }

    [Fact]
    public async Task A_user_without_a_name_sorts_first_and_never_matches_a_filter()
    {
        var client = NewClient();
        var created = await client.PostAsJsonAsync("/api/users", new { name = (string?)null }); // id 6
        Assert.True(created.IsSuccessStatusCode);

        var sorted = await GetPageAsync(client, "sort=name&limit=1");
        var filtered = await GetPageAsync(client, "name=a");

        Assert.Equal(new[] { 6 }, Ids(sorted));
        Assert.DoesNotContain(6, Ids(filtered));
    }

    [Fact]
    public async Task Get_all_is_unchanged()
    {
        var client = NewClient();

        var users = await client.GetFromJsonAsync<List<UserDto>>("/api/users");

        Assert.Equal(5, users!.Count);
    }

    [Fact]
    public async Task A_cursor_of_valid_base64_but_not_json_returns_400()
    {
        var client = NewClient();

        var response = await client.GetAsync("/api/users/page?cursor=aGVsbG8"); // "hello"

        await AssertValidationErrorAsync(response, "cursor");
    }
}
