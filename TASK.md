# A-02 Create and update with request models and validation

| Category | Level | Time |
| --- | --- | --- |
| ASP.NET Core Web API | Intermediate | 60 minutes |

## Context

`UsersController` (in `Controllers/UsersController.cs`) accepts the `User` entity straight from
the request body for create and update, validates nothing, and answers an empty `200 OK`, even
though the React app expects the saved user back. Two request types, `CreateUserRequest` and
`UpdateUserRequest`, are already at the bottom of the file but nothing uses them.

The users live in memory in `Repositories/UserRepository.cs` (registered as a singleton), so
there is no database to set up. Read `PRACTICAL.md` for how to run the API and the tests.

## Requirements

1. **Create.** `POST /api/users` takes a `CreateUserRequest` (not the `User` entity) and
   answers **201 Created** with the new user in the body and a `Location` header pointing at
   `/api/users/{id}`. A client must not be able to choose the new user's id.
2. **Update.** Replace `PUT /api/users` with `PUT /api/users/{id}` taking an
   `UpdateUserRequest`. Answer **200** with the updated user, or **404** ProblemDetails when no
   user has that id. The id in the route is the one that counts: remove `Id` from
   `UpdateUserRequest`, or reject a body whose `Id` doesn't match the route with a 400.
3. **Validation.** For both endpoints the name is required, is trimmed, and must be
   **2 to 50 characters** after trimming. Invalid input answers **400** with a
   `ValidationProblemDetails` body (`application/problem+json`) that names the `Name` field.
4. **Swagger.** Both actions declare their possible responses (`[ProducesResponseType]`).
5. **Frontend.** Update `userService.updateUser` in `frontend/src/services/userService.ts` to
   call the new route. Add and Edit on the Users page must still work.

## Acceptance criteria

- `dotnet test` passes, including the new tests in `tests/UserManager.Tests/CreateUpdateTests.cs`.
- `npm test -- --watchAll=false` (in `frontend`) passes, including `userService.test.ts`.
- Existing endpoints and tests keep working.

## Out of scope

- GET and DELETE by id (that is task A-01).
- Unique names, a real database.

## What we look at

Correct status codes and bodies first, then: request models kept separate from the entity,
validation that uses the framework (data annotations, `[ApiController]`) rather than hand-written
`if` checks everywhere, trimming done once, and small, readable actions. A short `NOTES.md` with
any trade-offs you made is welcome.
