# R-04 Accessible user form with validation and server errors

| Category | Level | Time |
| --- | --- | --- |
| React | Senior | 60 minutes |

## Context

The Add/Edit dialog on the Users page (`frontend/src/components/UserManagement.tsx`) accepts
anything. An empty name is sent to the API, errors are a generic snackbar behind the dialog,
the dialog closes even when the save failed, and a double click on **Submit** creates the user
twice. Screen-reader users get no feedback at all.

Rebuild the form so that it validates properly, explains problems in a way everyone can
perceive, and copes with the API rejecting a name. Keep the existing look (MUI `Dialog` and
`TextField`). Do this work in the browser: the API stays as it is, but assume it may answer
**400** with a `ValidationProblemDetails` body such as
`{ "errors": { "Name": ["That name is reserved."] } }`.

Read `PRACTICAL.md` for how to run the API, the React app and the tests.

## Requirements

- [ ] **Title.** The dialog's accessible name is **Add user** or **Edit user**.
- [ ] **Rules.** Validate the name after trimming spaces at both ends, with these messages:
  - empty: `Name is required.`
  - shorter than 2 or longer than 50 characters: `Name must be 2 to 50 characters.`
  - anything other than letters (any language), spaces, hyphens and apostrophes:
    `Name can only contain letters, spaces, hyphens and apostrophes.`
  - the same as another user's name, ignoring case: `A user with this name already exists.`
    When editing, the user's own current name is allowed.
- [ ] **When to show errors.** Don't show an error while the user is still typing for the first
      time. Show it when they leave the field or try to submit; from then on, update it as they
      type.
- [ ] **Accessible errors.** The message appears under the field, the field has
      `aria-invalid="true"`, and the message is the field's accessible description
      (`aria-describedby`). On a failed submit, focus moves to the name field.
- [ ] **Submitting.** **Enter** in the field submits. Nothing is sent while the form is invalid.
      The name is sent trimmed.
- [ ] **Saving state.** While the request runs, the submit button is disabled and reads
      `Saving…`, and no second request can be sent.
- [ ] **Server errors.** A 400 with an error for the name field shows the server's first
      message under the field (accept `Name` or `name`). Any other failure shows
      `Couldn't save the user. Try again.` in an alert (`role="alert"`) **inside the dialog**.
      In both cases the dialog stays open and keeps what was typed.
- [ ] **Clean slate.** Cancel closes the dialog; opening it again shows no old value or error.
      A successful save closes it and refreshes the list as today.

## Acceptance criteria

- `npm test -- --watchAll=false` (in `frontend`) passes, including the new tests in
  `frontend/src/components/UserManagement.form.test.tsx`. They fail until you finish the task.
- The existing tests keep passing, and `npm run build` succeeds with no TypeScript errors.
- No new npm packages: no form or validation library for this one.

## Run the tests

```powershell
cd frontend
npm install
npm test -- --watchAll=false
npm run build
```

## Out of scope

- Changing the API or adding fields other than the name.
- Optimistic updates (that is task R-03).

## What we look at

Correct behaviour first, then: validation rules written once as a pure function you could unit
test; errors derived from the value and a "touched" flag rather than kept in sync by hand;
real accessibility (labels, descriptions, focus) rather than visual-only red text; a submit path
that cannot run twice; and readable code, for example a `UserFormDialog` component pulled out of
the page. A short `NOTES.md` with any trade-offs you made is welcome.
