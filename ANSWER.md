# A-03 Cursor pagination, filtering and sorting — model answer

This branch is one good solution. Compare it with the task branch to see the whole change:
`git diff practical/api-03-cursor-pagination-filter-sort answer/api-03-cursor-pagination-filter-sort`.

## What changed

| File | Change |
| --- | --- |
| `Models/UserPageQuery.cs` | The query string as a model: `[Range(1, 100)]` on `Limit`, a `[RegularExpression]` on `Sort` |
| `Services/UserPager.cs` | Filter, total order, keyset condition, limit + 1 look-ahead, cursor encode and decode |
| `Controllers/UsersController.cs` | `GetPage` binds `UserPageQuery`, calls the pager, turns a bad cursor into a 400 on `cursor` |
| `tests/UserManager.Tests/PaginationExtraTests.cs` | Extra edge-case tests used when reviewing |

## The keyset condition

The cursor remembers the sort key of the last user on the page. The next page is every user
that comes **after** that key in the same order:

```csharp
// Positive when the user comes after the cursor in this sort order.
var result = byName ? NameComparer.Compare(user.Name ?? "", cursor.LastName ?? "") : 0;
if (result == 0) result = user.Id.CompareTo(cursor.LastId);   // the tie-breaker
return descending ? -result : result;
```

In SQL Server the same page for `sort=name` is:

```sql
SELECT TOP (@limit + 1) Id, Name
FROM Users
WHERE Name > @lastName OR (Name = @lastName AND Id > @lastId)
ORDER BY Name, Id;
-- Index: (Name, Id). With a case-insensitive collation, Name comparisons already ignore case.
```

It is an index seek whatever the depth, and inserts or deletes before the cursor can't shift the
next page, because the condition is about keys, not positions.

## Key decisions

1. **Keyset, not offset in disguise.** A cursor that holds `{ "offset": 40 }` is offset paging with
   extra steps: it still skips rows and still repeats or misses users when the list changes. The
   test that deletes user 1 between pages catches it.
2. **A total order.** Names repeat, so `ORDER BY Name` alone is not deterministic and a page
   boundary inside a run of equal names loses or repeats rows. Adding `Id` in the same direction
   makes every position unique.
3. **Limit + 1.** Fetching one extra row is the cheap way to know whether a next page exists, so
   the last page has `nextCursor: null` even when it is exactly full. No `COUNT(*)`.
4. **The cursor is bound to its query.** It stores the sort and filter it was made for. Using it
   with a different sort would compare a name against an id position and return nonsense, so it's
   a 400 instead.
5. **Opaque but not secret.** Base64url JSON is URL-safe and tells clients "don't parse this". It
   only describes a position the client could reach anyway, so it isn't signed. If it ever held
   anything sensitive (a tenant id, say), protect it with `IDataProtector` or an HMAC.
6. **Framework validation.** `[ApiController]` answers a bad `limit` or `sort` before the action
   runs. The cursor needs the pager to read it, so the action adds a model-state error and returns
   `ValidationProblem(ModelState)`: the same `ValidationProblemDetails` shape either way.
7. **Logic out of the controller.** `UserPager` is a static, pure function of the users and the
   query. Against a database it would become an `IQueryable` extension with the same steps.

## Common mistakes

- Encoding an offset or page number in the cursor.
- Sorting by name without a tie-breaker, or with the tie-breaker in the wrong direction for `-name`.
- Returning a cursor whenever the page is full, so clients make one extra empty request.
- Ordering with the culture-sensitive default comparer in one place and `OrdinalIgnoreCase` in
  another, so the order and the keyset condition disagree.
- Throwing (500) on a bad cursor instead of answering 400.
- Changing `GET /api/users` to the new shape and breaking the React app.
- Enumerating the repository's live list while another request adds to it (copy it first).

## Rubric (10 points)

| Area | Points | Intermediate bar | Senior bar |
| --- | --- | --- | --- |
| Works: visible tests pass | 4 | Visible tests pass | Visible and extra tests pass |
| Paging design: real keyset condition, total order, limit + 1 | 2 | Pages are correct with no changes | Stable under inserts and deletes, explained |
| Validation and errors: framework-based, consistent 400s | 2 | 400s for bad input | `ValidationProblemDetails` for every parameter, cursor bound to its query |
| Structure: logic outside the controller, cursor format explained | 1 | Readable action | Testable pager, signing trade-off named |
| Communication: commits or NOTES.md, the SQL index | 1 | Clear enough to follow | Index and query plan for SQL Server described |

A pass is 8 or more for senior.
