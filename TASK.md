# A-01 Finish GET and DELETE by id

| Category | Level | Time |
| --- | --- | --- |
| ASP.NET Core Web API | Intermediate | 60 minutes |

## Context

`UsersController` (in `Controllers/UsersController.cs`) has two endpoints that were never
finished:

- `GET /api/users/{id}` answers **200 with an empty body** when the user doesn't exist.
- `DELETE /api/users?id=5` takes the id from the query string and always answers **200**, even
  when nothing was deleted.

The users live in memory in `Repositories/UserRepository.cs` (registered as a singleton), so
there is no database to set up. Read `PRACTICAL.md` for how to run the API and the tests.

## Requirements

1. **GET by id.** `GET /api/users/{id}`:
   - **200** with the user when it exists
   - **404** with a [ProblemDetails](https://learn.microsoft.com/aspnet/core/web-api/handle-errors)
     body (`application/problem+json`) when it doesn't, with a `detail` that names the id
2. **DELETE by id.** Replace the query-string delete with `DELETE /api/users/{id}`:
   - **204 No Content** when the user existed and was deleted
   - **404** ProblemDetails when it didn't exist
   - the repository must tell the controller whether something was deleted. Don't look the
     user up twice in the controller to find out.
3. **Route constraint.** Both routes accept only whole numbers for `{id}`: `/api/users/abc`
   must not reach your action.
4. **Swagger.** Both actions declare their possible responses (`[ProducesResponseType]`), so
   Swagger at `/swagger` shows 200/404 and 204/404.
5. **Frontend.** Update `userService.deleteUser` in `frontend/src/services/userService.ts` to
   call the new route. Delete on the Users page must still work.

## Acceptance criteria

- `dotnet test` passes, including the new tests in `tests/UserManager.Tests/GetAndDeleteByIdTests.cs`.
- `npm test -- --watchAll=false` (in `frontend`) passes, including `userService.test.ts`.
- Existing endpoints and tests keep working.

## Out of scope

- Validation on create and update (that is task A-02).
- A real database.

## What we look at

Correct status codes first, then: consistent ProblemDetails, a repository API that reports what
it did, route constraints, Swagger metadata, and small, readable actions. A short `NOTES.md`
with any trade-offs you made is welcome.
