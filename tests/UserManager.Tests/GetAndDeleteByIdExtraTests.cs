using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc;

namespace UserManager.Tests;

// Extra edge-case tests used when reviewing A-01. They are not on the task branch.
public class GetAndDeleteByIdExtraTests
{
    private static HttpClient NewClient() => new ApiFactory().CreateClient();

    [Fact]
    public async Task Not_found_problem_details_names_the_id()
    {
        var problem = await (await NewClient().GetAsync("/api/users/999"))
            .Content.ReadFromJsonAsync<ProblemDetails>();

        Assert.Equal(404, problem?.Status);
        Assert.Contains("999", problem?.Detail);
    }

    [Fact]
    public async Task Deleting_twice_returns_204_then_404()
    {
        var client = NewClient();

        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync("/api/users/4")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.DeleteAsync("/api/users/4")).StatusCode);
    }

    [Fact]
    public async Task Non_numeric_id_does_not_reach_the_actions()
    {
        var client = NewClient();

        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync("/api/users/abc")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.DeleteAsync("/api/users/abc")).StatusCode);
    }

    [Fact]
    public async Task The_old_query_string_delete_is_gone()
    {
        var client = NewClient();

        var response = await client.DeleteAsync("/api/users?id=1");

        Assert.Equal(HttpStatusCode.MethodNotAllowed, response.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/users/1")).StatusCode);
    }
}
