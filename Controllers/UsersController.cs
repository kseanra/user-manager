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

    /// <summary>
    /// One page of users, filtered and sorted, with keyset (cursor) pagination.
    /// GET /api/users/page?limit=20&amp;cursor=...&amp;name=john&amp;sort=-name
    /// </summary>
    [HttpGet("page")]
    [ProducesResponseType(typeof(UserPage), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    public IActionResult GetPage([FromQuery] UserPageQuery query)
    {
        // limit and sort have already been validated by [ApiController].
        if (!UserPager.TryGetPage(_userRepository.GetAllUsers(), query, out var page))
        {
            ModelState.AddModelError("cursor",
                "The cursor can't be read, or belongs to a different sort or name filter. Start again without a cursor.");
            return ValidationProblem(ModelState);
        }

        return Ok(page);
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