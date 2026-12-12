# A-02 Create and update with request models and validation: model answer

This branch is one good solution. Compare it with the task branch to see the whole change:
`git diff practical/api-02-create-update-validation answer/api-02-create-update-validation`.

## What changed

| File | Change |
| --- | --- |
| `Controllers/UsersController.cs` | `POST` takes `CreateUserRequest` and answers 201 via `CreatedAtAction`. `PUT {id:int}` takes `UpdateUserRequest` and answers 200 or 404. The request types share validated `Name` rules |
| `Repositories/IUserRepository.cs`, `UserRepository.cs` | `UpdateUser(id, name)` returns the updated user or `null`. `AddUser` no longer throws on an empty list |
| `frontend/src/services/userService.ts` | `updateUser` calls `PUT /users/{id}` with `{ name }` |
| `tests/UserManager.Tests/CreateUpdateExtraTests.cs` | Extra edge-case tests used when reviewing |

## The request models

```csharp
public abstract class UserRequestBase
{
    private string _name = string.Empty;

    [Required]
    [StringLength(50, MinimumLength = 2)]
    public string Name
    {
        get => _name;
        set => _name = value?.Trim() ?? string.Empty;   // trimmed before validation runs
    }
}

public class CreateUserRequest : UserRequestBase { }
public class UpdateUserRequest : UserRequestBase { }
```

## Key decisions

1. **Request models, not the entity.** Binding `User` lets a client send `id` and, as the model
   grows, any other field (an over-posting risk). Request models list exactly what a client may
   send. `UpdateUserRequest` has no `Id`, so the route id is the only id.
2. **Let `[ApiController]` validate.** With data annotations on the model, an invalid request
   never reaches the action: the framework answers 400 with `ValidationProblemDetails`, keyed
   by field (`errors.Name`). There are no `if (ModelState.IsValid)` checks to forget.
3. **Trim in the setter.** Validation runs after binding, so trimming as the value is set makes
   `"  B  "` fail the 2-character rule and stores names without spaces. Alternatives: a custom
   `ValidationAttribute`, FluentValidation, or trimming in the action and validating by hand.
4. **`CreatedAtAction`.** It sets the 201 status, the `Location` header from the GET route and
   the body in one call, so the header can't drift from the real route.
5. **The repository returns the result.** `UpdateUser` returns `User?`, so the controller can
   tell 200 from 404 without a separate look-up.

## Common mistakes

- Keeping `User` as the parameter, so `{ "id": 1, "name": "x" }` can collide with an existing id.
- `return Ok()` or `Created("", null)` with no body or location.
- Validating the untrimmed name, so `"  B  "` passes.
- Hand-written checks that return a custom error object instead of `ValidationProblemDetails`.
- Changing the API but not `userService.updateUser`, which breaks Edit on the Users page.

## Rubric (10 points)

| Area | Points | Intermediate bar | Senior bar |
| --- | --- | --- | --- |
| Works: visible tests pass, Add and Edit work in the app | 4 | All visible tests pass | All visible and extra tests pass |
| HTTP semantics: 201 + Location + body, 200/400/404 | 2 | Correct codes | `CreatedAtAction`, consistent ProblemDetails |
| Validation: framework-based, trimmed, field named | 2 | 400 for bad names | Annotations or validator, trim before validate |
| Design: request models, route id wins, no over-posting | 1 | Request models used | Id removed from the update body, explained |
| Communication: commits or NOTES.md explain trade-offs | 1 | Clear enough to follow | Trade-offs named, such as setter trim versus a validator |

A pass is 6 or more for intermediate and 8 or more for senior.
