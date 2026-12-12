using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Net.Http.Headers;
using user_manager.Models;
using user_manager.Repositories;

namespace user_manager.Controllers;

[ApiController]
[Route("api/[controller]")]
public class UsersController : ControllerBase
{
    private readonly IUserRepository _userRepository;

    public UsersController(IUserRepository userRepository)
    {
        _userRepository = userRepository;
    }

    [HttpGet("healthy")]
    public IActionResult Healthy()
    {
        return Ok();
    }

    [HttpGet]
    public IActionResult GetAllUsers([FromQuery] int[] ids = null) {
        var users = _userRepository.GetAllUsers(ids);
        return Ok(users);
    }

    /// <summary>One user, with a strong ETag built from its version.</summary>
    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(User), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status304NotModified)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public IActionResult GetUserById(int id)
    {
        var user = _userRepository.GetUserById(id);
        if (user is null) return UserNotFound(id);

        var etag = ETagFor(user.Version);
        Response.GetTypedHeaders().ETag = etag;

        // If-None-Match uses the weak comparison (RFC 9110, section 13.1.2).
        var ifNoneMatch = Request.GetTypedHeaders().IfNoneMatch;
        if (ifNoneMatch.Any(tag => tag.Equals(EntityTagHeaderValue.Any) || tag.Compare(etag, useStrongComparison: false)))
        {
            return StatusCode(StatusCodes.Status304NotModified);
        }

        return Ok(user);
    }

    [HttpPost]
    public IActionResult CreateUser(User user){
        _userRepository.AddUser(user);
        return Ok();
    }

    /// <summary>
    /// Conditional rename: the client must send the ETag it read in If-Match. A stale ETag means
    /// someone else saved first, so nothing changes and the answer is 412.
    /// </summary>
    [HttpPut("{id:int}")]
    [ProducesResponseType(typeof(User), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status412PreconditionFailed)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status428PreconditionRequired)]
    public IActionResult UpdateUser(int id, UpdateUserRequest request)
    {
        // 404 wins over the precondition checks: there is nothing to be stale against.
        if (_userRepository.GetUserById(id) is null) return UserNotFound(id);

        if (Request.Headers.IfMatch.Count == 0)
        {
            return Problem(
                statusCode: StatusCodes.Status428PreconditionRequired,
                title: "If-Match header required",
                detail: "Send the ETag from GET /api/users/{id} in an If-Match header, so a newer change isn't overwritten.");
        }

        // The comparison runs inside the repository's lock, together with the write.
        var ifMatch = Request.GetTypedHeaders().IfMatch;
        var outcome = _userRepository.TryUpdateName(id, request.Name, version => Matches(ifMatch, version), out var updated);

        return outcome switch
        {
            UpdateOutcome.Updated => OkWithETag(updated!),
            UpdateOutcome.NotFound => UserNotFound(id),
            _ => PreconditionFailed(id),
        };
    }

    /// <summary>The old unconditional update. Kept for the React app; it still bumps the version.</summary>
    [HttpPut]
    public IActionResult PathUser(User user){
        _userRepository.UpdateUser(user);
        return Ok();
    }

    [HttpDelete]
    public IActionResult DeleteUserById(int id){
        _userRepository.DeleteUser(id);
        return Ok();
    }

    private static EntityTagHeaderValue ETagFor(long version) => new($"\"{version}\"");

    /// <summary>If-Match uses the strong comparison: a weak ETag never matches.</summary>
    private static bool Matches(IList<EntityTagHeaderValue> ifMatch, long version)
    {
        var current = ETagFor(version);
        return ifMatch.Any(tag => tag.Equals(EntityTagHeaderValue.Any) || tag.Compare(current, useStrongComparison: true));
    }

    private IActionResult OkWithETag(User user)
    {
        Response.GetTypedHeaders().ETag = ETagFor(user.Version);
        return Ok(user);
    }

    private IActionResult UserNotFound(int id) =>
        Problem(statusCode: StatusCodes.Status404NotFound, title: "User not found", detail: $"No user has id {id}.");

    private IActionResult PreconditionFailed(int id)
    {
        // Send the current ETag so the client can reload and decide what to do.
        var current = _userRepository.GetUserById(id);
        if (current is not null) Response.GetTypedHeaders().ETag = ETagFor(current.Version);

        return Problem(
            statusCode: StatusCodes.Status412PreconditionFailed,
            title: "The user has changed",
            detail: "Someone else saved this user after you loaded it. Reload it and apply your change again.");
    }
}

public class CreateUserRequest
{
    public string Name { get; set; } = string.Empty;
}

/// <summary>The body of PUT /api/users/{id}. There is no Id: the route id is the only id.</summary>
public class UpdateUserRequest
{
    [Required]
    [StringLength(50, MinimumLength = 1)]
    public string Name { get; set; } = string.Empty;
}
