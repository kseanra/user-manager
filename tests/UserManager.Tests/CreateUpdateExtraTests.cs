using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc;

namespace UserManager.Tests;

// Extra edge-case tests used when reviewing A-02. They are not on the task branch.
public class CreateUpdateExtraTests
{
    private static HttpClient NewClient() => new ApiFactory().CreateClient();

    [Theory]
    [InlineData("A")]
    [InlineData("   ")]
    [InlineData("  B  ")]
    public async Task Names_shorter_than_2_characters_after_trimming_are_rejected(string name)
    {
        var response = await NewClient().PostAsJsonAsync("/api/users", new { name });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ValidationProblemDetails>();
        Assert.Contains("Name", problem!.Errors.Keys);
    }

    [Fact]
    public async Task A_51_character_name_is_rejected_on_update()
    {
        var response = await NewClient().PutAsJsonAsync("/api/users/1", new { name = new string('x', 51) });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task The_name_is_stored_trimmed()
    {
        var response = await NewClient().PostAsJsonAsync("/api/users", new { name = "  Ada Lovelace  " });

        Assert.Equal("Ada Lovelace", (await response.Content.ReadFromJsonAsync<UserDto>())?.Name);
    }

    [Fact]
    public async Task A_client_cannot_choose_the_new_id()
    {
        var response = await NewClient().PostAsJsonAsync("/api/users", new { id = 1, name = "Copy Cat" });

        var user = await response.Content.ReadFromJsonAsync<UserDto>();
        Assert.NotEqual(1, user?.Id);
    }

    [Fact]
    public async Task Update_uses_the_route_id_not_the_body()
    {
        var client = NewClient();

        await client.PutAsJsonAsync("/api/users/2", new { id = 3, name = "Route Wins" });

        Assert.Equal("Route Wins", (await client.GetFromJsonAsync<UserDto>("/api/users/2"))?.Name);
        Assert.Equal("Mike Davis", (await client.GetFromJsonAsync<UserDto>("/api/users/3"))?.Name);
    }
}
