using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using user_manager.RateLimiting;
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
    [DisableRateLimiting]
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

    [HttpPost]
    [EnableRateLimiting(RateLimitPolicies.Writes)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
    public IActionResult CreateUser(User user){
        _userRepository.AddUser(user);
        return Ok();
    }

    [HttpPut]
    [EnableRateLimiting(RateLimitPolicies.Writes)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
    public IActionResult PathUser(User user){
        _userRepository.UpdateUser(user);
        return Ok();
    }

    [HttpDelete]
    [EnableRateLimiting(RateLimitPolicies.Writes)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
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