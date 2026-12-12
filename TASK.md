# A-03 Cursor pagination, filtering and sorting

| Category | Level | Time |
| --- | --- | --- |
| ASP.NET Core Web API | Senior | 60 minutes |

## Context

`GET /api/users` returns every user in one response. That is fine for five users, but the
product will soon hold tens of thousands, and the React app wants to page, search and sort on
the server (task R-02 did it in the browser). Offset paging (`?page=3`) has been ruled out: it
gets slower the deeper you go, and rows shift between requests when users are added or deleted.

Build a new endpoint with **keyset (cursor) pagination**. Keep `GET /api/users` exactly as it
is, because the React app still uses it. A stub action `GetPage` and a `UserPage` response type
(`Models/UserPage.cs`) are in place.

The users live in memory in `Repositories/UserRepository.cs` (registered as a singleton), so
there is no database to set up. Write the paging logic as if it were going to run against a
database index: no "load everything and skip N". Read `PRACTICAL.md` for how to run the API and
the tests.

## Requirements

- [ ] **Endpoint.** `GET /api/users/page` answers **200** with
      `{ "items": [ ...users ], "nextCursor": "..." }`. `nextCursor` is **null on the last
      page**, including when the last page is exactly full.
- [ ] **Limit.** `limit` is the page size: default **20**, allowed **1 to 100**.
- [ ] **Filter.** `name` keeps users whose name contains the text, ignoring case and spaces at
      either end. A user with no name never matches a filter.
- [ ] **Sort.** `sort` is one of `id` (the default), `-id`, `name` or `-name` (`-` means
      descending). Names are compared ignoring case. Ties are broken by `id` in the same
      direction, so the order is always total.
- [ ] **Cursor.** `cursor` is an **opaque, URL-safe** string from a previous response. Following
      cursors from the first page must return every matching user **exactly once**, even if
      users are added or deleted between requests.
- [ ] **Errors.** A bad `limit`, an unknown `sort`, or a cursor that can't be read answers
      **400** with a `ValidationProblemDetails` body (`application/problem+json`) whose
      `errors` name the parameter (`limit`, `sort` or `cursor`). A cursor used with a different
      `sort` or `name` than the request that produced it is also a 400 on `cursor`.
- [ ] **Swagger.** The action declares its responses (`[ProducesResponseType]`).

## Acceptance criteria

- `dotnet test` passes, including the new tests in
  `tests/UserManager.Tests/PaginationTests.cs`. They fail until you finish the task.
- The existing tests keep passing; `GET /api/users` is unchanged.
- No new NuGet packages.

## Run the tests

```powershell
dotnet test
```

## Out of scope

- A real database, total counts, "jump to page N", previous-page cursors.
- Changing the React app.

## What we look at

Correct results first, then: a real keyset condition ("after the last key") rather than an
offset hidden inside the cursor; a stable, total sort order; validation that uses the framework
(`[ApiController]`, data annotations, `ValidationProblem`) rather than ad-hoc error objects;
paging logic kept out of the controller where it can be tested; and a cursor format you can
explain (what it contains, whether it needs signing). A short `NOTES.md` with the index you
would create for this query in SQL Server is welcome.
