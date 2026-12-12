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

    // TODO(task A-03): page, filter and sort the users with a cursor. See TASK.md.
    // GET /api/users/page?limit=20&cursor=...&name=john&sort=-name
    [HttpGet("page")]
    public IActionResult GetPage(
        [FromQuery] int limit = 20,
        [FromQuery] string? cursor = null,
        [FromQuery] string? name = null,
        [FromQuery] string sort = "id")
    {
        return StatusCode(StatusCodes.Status501NotImplemented);
    }

    [HttpGet("{id}")]
    public IActionResult GetUserById(int id){

        var user = _userRepository.GetUserById(id);
        return Ok(user);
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