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

    // TODO(task A-04): send an ETag, answer 404 and 304. See TASK.md.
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

    // TODO(task A-04): add PUT /api/users/{id} with If-Match. Keep this one for the React app.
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