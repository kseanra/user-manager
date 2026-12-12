using System.Net;
using System.Net.Http.Json;

namespace UserManager.Tests;

// Task A-01. Each test builds its own API so that deletes in one test don't affect another.
public class GetAndDeleteByIdTests
{
    private static HttpClient NewClient() => new ApiFactory().CreateClient();

    [Fact]
    public async Task Get_existing_user_returns_200_and_the_user()
    {
        var client = NewClient();

        var response = await client.GetAsync("/api/users/2");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var user = await response.Content.ReadFromJsonAsync<UserDto>();
        Assert.Equal(new UserDto(2, "Sarah Johnson"), user);
    }

    [Fact]
    public async Task Get_missing_user_returns_404_problem_details()
    {
        var client = NewClient();

        var response = await client.GetAsync("/api/users/999");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Delete_existing_user_returns_204_and_removes_it()
    {
        var client = NewClient();

        var response = await client.DeleteAsync("/api/users/3");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var after = await client.GetAsync("/api/users/3");
        Assert.Equal(HttpStatusCode.NotFound, after.StatusCode);
    }

    [Fact]
    public async Task Delete_missing_user_returns_404()
    {
        var client = NewClient();

        var response = await client.DeleteAsync("/api/users/999");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}
