using Microsoft.AspNetCore.Mvc;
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

    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(User), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public IActionResult GetUserById(int id)
    {
        var user = _userRepository.GetUserById(id);
        return user is null ? UserNotFound(id) : Ok(user);
    }

    [HttpPost]
    public IActionResult CreateUser(User user){
        _userRepository.AddUser(user);
        return Ok();
    }

    [HttpPut]
    public IActionResult PathUser(User user){
        _userRepository.UpdateUser(user);
        return Ok();
    }

    [HttpDelete("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public IActionResult DeleteUserById(int id)
    {
        return _userRepository.DeleteUser(id) ? NoContent() : UserNotFound(id);
    }

    /// <summary>One 404 shape for every action: RFC 7807 ProblemDetails.</summary>
    private ObjectResult UserNotFound(int id) =>
        Problem(
            statusCode: StatusCodes.Status404NotFound,
            title: "User not found",
            detail: $"No user has id {id}.");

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