using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using user_manager.Models;
using user_manager.Repositories;
using user_manager.Services;

namespace user_manager.Controllers;

[ApiController]
[Route("api/[controller]")]
public class UsersController : ControllerBase
{
    private readonly IUserRepository _userRepository;
    private readonly IIdempotencyStore _idempotency;

    public UsersController(IUserRepository userRepository, IIdempotencyStore idempotency)
    {
        _userRepository = userRepository;
        _idempotency = idempotency;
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

    [HttpGet("{id}")]
    public IActionResult GetUserById(int id){

        var user = _userRepository.GetUserById(id);
        return Ok(user);
    }

    /// <summary>
    /// Creates a user. With an Idempotency-Key header, a retry of the same request gets the first
    /// response again instead of creating a second user.
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(User), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public IActionResult CreateUser(
        CreateUserRequest request,
        [FromHeader(Name = IdempotencyHeaders.Key)] string? idempotencyKey)
    {
        if (idempotencyKey is null)
        {
            return ToResult(Create(request));
        }

        if (!IsValidKey(idempotencyKey))
        {
            return Problem(
                statusCode: StatusCodes.Status400BadRequest,
                title: "Invalid Idempotency-Key",
                detail: "Idempotency-Key must be 1 to 100 visible ASCII characters with no spaces.");
        }

        var claim = _idempotency.TryBegin(idempotencyKey, Fingerprint(request));
        switch (claim.Outcome)
        {
            case IdempotencyOutcome.Replay:
                Response.Headers[IdempotencyHeaders.Replayed] = "true";
                return ToResult(claim.Response!);

            case IdempotencyOutcome.InFlight:
                Response.Headers.RetryAfter = "1";
                return Problem(
                    statusCode: StatusCodes.Status409Conflict,
                    title: "Request already in progress",
                    detail: "A request with this Idempotency-Key is still being processed. Retry shortly.");

            case IdempotencyOutcome.Mismatch:
                return Problem(
                    statusCode: StatusCodes.Status422UnprocessableEntity,
                    title: "Idempotency-Key reused",
                    detail: "This Idempotency-Key was already used with a different request body.");
        }

        // Started: this request owns the key until it completes or releases it.
        try
        {
            var stored = Create(request);
            _idempotency.Complete(idempotencyKey, stored);
            return ToResult(stored);
        }
        catch
        {
            _idempotency.Release(idempotencyKey);
            throw;
        }
    }

    /// <summary>Creates the user and describes the 201 response, with a copy of the user as it is now.</summary>
    private StoredResponse Create(CreateUserRequest request)
    {
        var user = new User { Name = request.Name };
        _userRepository.AddUser(user);
        return new StoredResponse(
            StatusCodes.Status201Created,
            $"/api/users/{user.Id}",
            new User { Id = user.Id, Name = user.Name });
    }

    private IActionResult ToResult(StoredResponse stored)
    {
        if (stored.Location is not null)
        {
            Response.Headers.Location = stored.Location;
        }
        return StatusCode(stored.StatusCode, stored.Body);
    }

    private static bool IsValidKey(string key) =>
        key.Length is >= 1 and <= 100 && key.All(c => c > ' ' && c <= '~');

    /// <summary>A stable hash of the request model, so a reused key with another body is detected.</summary>
    private static string Fingerprint(CreateUserRequest request) =>
        Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(request)));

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

}

public class CreateUserRequest
{
    public string Name { get; set; } = string.Empty;
}

public class UpdateUserRequest
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
}