# R-01 User detail page

| Category | Level | Time |
| --- | --- | --- |
| React | Intermediate | 60 minutes |

## Context

The **Users** page lists users in a table, but there is no way to open one user. The route
`/users/:id` is already registered in `App.tsx` and points to an empty `UserDetail` page, and
`userService.getUserById` was never finished: it returns a promise that never resolves.

Read `PRACTICAL.md` for how to run the API, the React app and the tests.

## Requirements

1. **Service.** Implement `userService.getUserById(id)` in `frontend/src/services/userService.ts`
   so it calls `GET /api/users/{id}` with the existing axios instance and returns the user.
2. **Page.** Build `frontend/src/components/UserDetail.tsx` for the route `/users/:id`:
   - read `id` from the URL and load that user when the page opens, and again if `id` changes
   - show a loading indicator while the request runs
   - show the user's **id** and **name** (an MUI `Card` is fine)
   - show **"User not found"** when the API answers 404, or answers 200 with an empty body
     (today's API does the latter for an unknown id)
   - show an error message (MUI `Alert`) for any other failure
   - show **"User not found"** without calling the API when `id` is not a positive whole number
   - a **Back** button that goes to `/users`
3. **Navigation.** On the Users page, make each user's name a link to `/users/{id}`.
   The Edit and Delete buttons must keep working.

## Acceptance criteria

- `npm test -- --watchAll=false` (in `frontend`) passes, including the new tests in
  `UserDetail.test.tsx` and `userService.test.ts`. They fail until you finish the task.
- `npm run build` succeeds with no TypeScript errors.
- In the browser, clicking a name on `/users` opens its page, and `/users/999` shows
  "User not found".

## Out of scope

- Editing or deleting from the detail page.
- Changes to the ASP.NET Core API.
- Styling beyond MUI defaults.

## What we look at

Correct behaviour first, then: how you handle loading, error and not-found states; a
request that finishes after the user has left the page; clear types (no `any`); and small,
readable components. A short `NOTES.md` with any trade-offs you made is welcome.
