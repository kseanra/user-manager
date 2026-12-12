using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace UserManager.Tests;

// Task A-03. Each test builds its own API so that changes in one test don't affect another.
// The five seed users are 1 John Smith, 2 Sarah Johnson, 3 Mike Davis, 4 Lisa Wilson, 5 David Brown.
public class PaginationTests
{
    private static HttpClient NewClient() => new ApiFactory().CreateClient();

    /// <summary>Adds users through the existing POST endpoint. They get ids 6, 7, ...</summary>
    internal static async Task AddUsersAsync(HttpClient client, params string[] names)
    {
        foreach (var name in names)
        {
            var response = await client.PostAsJsonAsync("/api/users", new { name });
            Assert.True(response.IsSuccessStatusCode, $"POST /api/users failed: {response.StatusCode}");
        }
    }

    internal static async Task<PageDto> GetPageAsync(HttpClient client, string query)
    {
        var response = await client.GetAsync($"/api/users/page?{query}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var page = await response.Content.ReadFromJsonAsync<PageDto>();
        Assert.NotNull(page);
        return page!;
    }

    internal static string CursorParam(string? cursor) => $"cursor={Uri.EscapeDataString(cursor!)}";

    internal static int[] Ids(PageDto page) => page.Items.Select(u => u.Id).ToArray();

    /// <summary>Asserts a 400 ValidationProblemDetails whose errors name the given field.</summary>
    internal static async Task AssertValidationErrorAsync(HttpResponseMessage response, string field)
    {
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var keys = doc.RootElement.GetProperty("errors").EnumerateObject().Select(p => p.Name).ToList();
        Assert.Contains(keys, k => k.Equals(field, StringComparison.OrdinalIgnoreCase)
                                || k.EndsWith("." + field, StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public async Task First_page_returns_limit_users_in_id_order_and_a_cursor()
    {
        var client = NewClient();

        var page = await GetPageAsync(client, "limit=2");

        Assert.Equal(new[] { 1, 2 }, Ids(page));
        Assert.False(string.IsNullOrEmpty(page.NextCursor));
    }

    [Fact]
    public async Task Following_the_cursors_returns_every_user_once()
    {
        var client = NewClient();
        await AddUsersAsync(client, "Ada Lovelace", "Alan Turing", "Grace Hopper", "Linus Torvalds",
            "Margaret Hamilton", "Barbara Liskov", "Ken Thompson"); // ids 6..12

        var seen = new List<int>();
        var pages = 0;
        string query = "limit=5";
        while (true)
        {
            var page = await GetPageAsync(client, query);
            pages++;
            seen.AddRange(Ids(page));
            if (page.NextCursor is null) break;
            Assert.True(pages < 10, "The cursor never ran out");
            query = $"limit=5&{CursorParam(page.NextCursor)}";
        }

        Assert.Equal(Enumerable.Range(1, 12), seen);
        Assert.Equal(3, pages);
    }

    [Fact]
    public async Task A_page_that_ends_exactly_at_the_last_user_has_no_cursor()
    {
        var client = NewClient();

        var page = await GetPageAsync(client, "limit=5");

        Assert.Equal(new[] { 1, 2, 3, 4, 5 }, Ids(page));
        Assert.Null(page.NextCursor);
    }

    [Fact]
    public async Task Name_filter_matches_part_of_the_name_ignoring_case()
    {
        var client = NewClient();

        var page = await GetPageAsync(client, "name=JOHN");

        Assert.Equal(new[] { "John Smith", "Sarah Johnson" }, page.Items.Select(u => u.Name));
        Assert.Null(page.NextCursor);
    }

    [Fact]
    public async Task Sort_by_name_descending_breaks_ties_by_id_across_pages()
    {
        var client = NewClient();
        await AddUsersAsync(client, "Mike Davis"); // a second Mike Davis, id 6

        var first = await GetPageAsync(client, "sort=-name&limit=2");
        var second = await GetPageAsync(client, $"sort=-name&limit=2&{CursorParam(first.NextCursor)}");
        var third = await GetPageAsync(client, $"sort=-name&limit=2&{CursorParam(second.NextCursor)}");

        // Sarah Johnson, Mike Davis (6), Mike Davis (3), Lisa Wilson, John Smith, David Brown
        Assert.Equal(new[] { 2, 6 }, Ids(first));
        Assert.Equal(new[] { 3, 4 }, Ids(second));
        Assert.Equal(new[] { 1, 5 }, Ids(third));
        Assert.Null(third.NextCursor);
    }

    [Fact]
    public async Task Deletes_and_inserts_between_pages_do_not_skip_or_repeat_users()
    {
        var client = NewClient();
        var first = await GetPageAsync(client, "limit=2");
        Assert.Equal(new[] { 1, 2 }, Ids(first));

        // Someone deletes a user we have already seen and adds a new one.
        Assert.True((await client.DeleteAsync("/api/users?id=1")).IsSuccessStatusCode);
        await AddUsersAsync(client, "New Person"); // id 6

        var second = await GetPageAsync(client, $"limit=2&{CursorParam(first.NextCursor)}");

        Assert.Equal(new[] { 3, 4 }, Ids(second));
    }

    [Theory]
    [InlineData("limit=0")]
    [InlineData("limit=101")]
    public async Task A_limit_outside_1_to_100_returns_400(string query)
    {
        var client = NewClient();

        var response = await client.GetAsync($"/api/users/page?{query}");

        await AssertValidationErrorAsync(response, "limit");
    }

    [Fact]
    public async Task An_unknown_sort_returns_400()
    {
        var client = NewClient();

        var response = await client.GetAsync("/api/users/page?sort=email");

        await AssertValidationErrorAsync(response, "sort");
    }

    [Fact]
    public async Task A_cursor_that_is_not_ours_returns_400()
    {
        var client = NewClient();

        var response = await client.GetAsync("/api/users/page?cursor=not-a-real-cursor");

        await AssertValidationErrorAsync(response, "cursor");
    }
}

/// <summary>The JSON shape of GET /api/users/page.</summary>
public record PageDto(List<UserDto> Items, string? NextCursor);
