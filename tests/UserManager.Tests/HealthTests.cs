using System.Net.Http.Json;
using System.Net;

namespace UserManager.Tests;

public class HealthTests : IClassFixture<ApiFactory>
{
    private readonly HttpClient _client;

    public HealthTests(ApiFactory factory) => _client = factory.CreateClient();

    [Fact]
    public async Task Healthy_returns_200()
    {
        var response = await _client.GetAsync("/api/users/healthy");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Get_all_returns_the_five_seed_users()
    {
        var users = await _client.GetFromJsonAsync<List<UserDto>>("/api/users");
        Assert.NotNull(users);
        Assert.Equal(5, users!.Count);
    }
}

/// <summary>The JSON shape the API returns for a user.</summary>
public record UserDto(int Id, string? Name);
