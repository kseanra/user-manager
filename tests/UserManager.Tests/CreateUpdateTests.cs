using System.Net;
using System.Net.Http.Json;

namespace UserManager.Tests;

// Task A-02. Each test builds its own API so that changes in one test don't affect another.
public class CreateUpdateTests
{
    private static HttpClient NewClient() => new ApiFactory().CreateClient();

    [Fact]
    public async Task Create_returns_201_with_the_new_user_and_its_location()
    {
        var client = NewClient();

        var response = await client.PostAsJsonAsync("/api/users", new { name = "Grace Hopper" });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var user = await response.Content.ReadFromJsonAsync<UserDto>();
        Assert.Equal("Grace Hopper", user?.Name);
        Assert.True(user!.Id > 5);
        Assert.Equal($"/api/users/{user.Id}", response.Headers.Location?.AbsolutePath, ignoreCase: true);
    }

    [Fact]
    public async Task Create_with_an_empty_name_returns_400_problem_details()
    {
        var client = NewClient();

        var response = await client.PostAsJsonAsync("/api/users", new { name = "" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Update_returns_200_with_the_updated_user()
    {
        var client = NewClient();

        var response = await client.PutAsJsonAsync("/api/users/2", new { name = "Sarah Connor" });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(new UserDto(2, "Sarah Connor"), await response.Content.ReadFromJsonAsync<UserDto>());
        Assert.Equal(new UserDto(2, "Sarah Connor"), await client.GetFromJsonAsync<UserDto>("/api/users/2"));
    }

    [Fact]
    public async Task Update_of_a_missing_user_returns_404()
    {
        var client = NewClient();

        var response = await client.PutAsJsonAsync("/api/users/999", new { name = "Nobody" });

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}
