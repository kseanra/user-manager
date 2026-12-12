# A-01 Finish GET and DELETE by id: model answer

This branch is one good solution. Compare it with the task branch to see the whole change:
`git diff practical/api-01-get-and-delete-by-id answer/api-01-get-and-delete-by-id`.

## What changed

| File | Change |
| --- | --- |
| `Repositories/IUserRepository.cs`, `UserRepository.cs` | `DeleteUser` returns `bool`: true when a user was removed |
| `Controllers/UsersController.cs` | `{id:int}` routes, `[ProducesResponseType]`, 200/404 for GET, 204/404 for DELETE, one `UserNotFound` helper |
| `frontend/src/services/userService.ts` | `deleteUser` calls `DELETE /users/{id}` |
| `tests/UserManager.Tests/GetAndDeleteByIdExtraTests.cs` | Extra edge-case tests used when reviewing |

## The controller

```csharp
[HttpGet("{id:int}")]
[ProducesResponseType(typeof(User), StatusCodes.Status200OK)]
[ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
public IActionResult GetUserById(int id)
{
    var user = _userRepository.GetUserById(id);
    return user is null ? UserNotFound(id) : Ok(user);
}

[HttpDelete("{id:int}")]
[ProducesResponseType(StatusCodes.Status204NoContent)]
[ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
public IActionResult DeleteUserById(int id)
{
    return _userRepository.DeleteUser(id) ? NoContent() : UserNotFound(id);
}

private ObjectResult UserNotFound(int id) =>
    Problem(statusCode: StatusCodes.Status404NotFound,
            title: "User not found",
            detail: $"No user has id {id}.");
```

## Key decisions

1. **`Problem(...)`, not `NotFound()`.** `ControllerBase.Problem` writes an RFC 7807 body with
   `application/problem+json`, the same shape ASP.NET Core uses for its own errors (model
   validation, `[ApiController]` 400s). Clients get one error format.
2. **The repository reports what it did.** Returning `bool` from `DeleteUser` avoids a
   look-up-then-delete in the controller. That pattern costs two calls and can race when two
   requests delete the same user at once.
3. **Route constraints.** `{id:int}` means `/api/users/abc` never matches, so the action never
   sees a bad id (the router answers 404). Without it, model binding answers 400 instead.
4. **204 for delete.** A successful delete has nothing to return. 200 with an empty body tells
   the client less.
5. **Swagger metadata.** `[ProducesResponseType]` documents the responses and lets generated
   clients type them. Returning `ActionResult<User>` from GET is an equally good choice.

## Common mistakes

- `return NotFound();` with no body, or a custom error object instead of ProblemDetails.
- Keeping `[HttpDelete]` without a route template, so the id still comes from the query string.
- Changing the API but not `userService.deleteUser`, which breaks Delete on the Users page.
- Calling `GetUserById` in the controller before deleting, instead of changing the repository.
- Returning `Ok()` after the delete, or `NoContent()` even when nothing was deleted.

## Rubric (10 points)

| Area | Points | Intermediate bar | Senior bar |
| --- | --- | --- | --- |
| Works: visible tests pass, frontend delete works | 4 | All visible tests pass | All visible and extra tests pass |
| HTTP semantics: 200/404, 204/404, ProblemDetails | 2 | Correct codes | ProblemDetails used consistently, with a helpful `detail` |
| Design: repository returns the result, `{id:int}` | 2 | One of the two | Both, without a double look-up |
| API docs: `[ProducesResponseType]` or `ActionResult<T>` | 1 | Present on GET | Accurate on both |
| Communication: commits or NOTES.md explain trade-offs | 1 | Clear enough to follow | Trade-offs named, such as 404 versus 204 for a repeated delete |

A pass is 6 or more for intermediate and 8 or more for senior.
