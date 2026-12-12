# R-04 Accessible user form with validation and server errors — model answer

This branch is one good solution. Compare it with the task branch to see the whole change:
`git diff practical/react-04-accessible-user-form-validation answer/react-04-accessible-user-form-validation`.

## What changed

| File | Change |
| --- | --- |
| `frontend/src/components/userNameRules.ts` | `validateUserName` (all client rules, one pure function) and `serverNameError` (reads a 400 `ValidationProblemDetails`) |
| `frontend/src/components/UserFormDialog.tsx` | The form: value, touched flag, server and form errors, saving state, focus handling |
| `frontend/src/components/UserManagement.tsx` | Uses the dialog; `handleSave` lets errors propagate so the dialog can show them. The old `request`/`name`/`edituser` state is gone |
| `frontend/src/components/*.extra.test.tsx`, `userNameRules.test.ts` | Extra edge-case tests and unit tests for the rules |

## The shape of the form

```tsx
const clientError = validateUserName(value, existingUsers, user?.id); // derived, never stored
const shownError = serverError ?? (touched ? clientError : null);

<Box component="form" noValidate onSubmit={handleSubmit}>
  <DialogTitle>{user ? 'Edit user' : 'Add user'}</DialogTitle>   {/* names the dialog */}
  ...
  <TextField
    required label="Name" inputRef={inputRef} value={value}
    onChange={(e) => { setValue(e.target.value); setServerError(null); }}
    onBlur={() => setTouched(true)}
    error={Boolean(shownError)}               // aria-invalid="true"
    helperText={shownError || undefined}       // linked with aria-describedby
  />
  <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Submit'}</Button>
</Box>
```

## Key decisions

1. **Rules in one pure function.** `validateUserName(value, users, editingId)` returns the first
   message or `null`. It is unit tested on its own (`userNameRules.test.ts`) and could be shared
   with other forms. The trim happens there, once.
2. **Derive errors; store only what the user did.** State is the value, a `touched` flag, and the
   last server error. The client error is computed each render, so it can't drift out of sync
   with the value, and "show after blur or submit, then live" falls out of `touched`.
3. **Let MUI wire the accessibility, then check it.** `error` sets `aria-invalid`, `helperText`
   gets an id that the input references in `aria-describedby`, and `DialogTitle` names the
   dialog through `aria-labelledby`. The tests assert the accessible description, not just the
   red text. `noValidate` turns off the browser's own bubbles, which would otherwise fire first
   because of `required`.
4. **Focus on failure.** After a failed submit, focus goes to the field, so a screen reader reads
   the label, the invalid state and the message together. With more fields you would focus the
   first invalid one, or an error summary.
5. **A ref guards the submit.** `disabled={saving}` covers clicks, but two submits in the same
   frame (double click, Enter plus click) both see `saving === false` in their closures. The
   `inFlight` ref is shared, so the second one returns at once.
6. **Two kinds of server failure.** A 400 with a name error is a field problem: show it under
   the field and clear it when the user types. Anything else is a form problem: an `Alert`
   (which has `role="alert"`) inside the dialog, so it's announced and not hidden behind the
   modal like the old snackbar. The dialog stays open with the value either way.
7. **A fresh form per opening.** The parent bumps a `key` when it opens the dialog. That resets
   all form state without a `useEffect` that copies props into state.
8. **Unicode letters.** `/^[\p{L}\p{M}' -]+$/u` accepts "Zoë", "Núñez" and "李小龍"; `[A-Za-z]`
   would reject real names.

## Common mistakes

- Showing "Name is required." the moment the dialog opens, or on the first key press.
- Red text with no `aria-invalid` / `aria-describedby`, so screen readers get nothing.
- Keeping an `errors` state object updated in several handlers, which goes stale.
- Leaving native validation on, so the browser bubble appears instead of the app's message.
- Disabling the button but not guarding the handler, so Enter or a fast double click submits twice.
- Catching the error in the page and closing the dialog anyway, losing what the user typed.
- Comparing names without trimming or ignoring case, or blocking a user from keeping their own name.
- `[A-Za-z]` for "letters".

## Rubric (10 points)

| Area | Points | Intermediate bar | Senior bar |
| --- | --- | --- | --- |
| Works: visible tests pass, the dialog behaves as described | 4 | Visible tests pass | Visible and extra tests pass |
| Accessibility: name, invalid state, description, focus, announced alert | 2 | Messages shown under the field | All ARIA wiring verified and focus managed |
| Validation design: pure rules, derived errors, trim once | 2 | Rules work | Pure, tested function and derived errors |
| Robustness: double submit, server 400 mapping, dialog stays open | 1 | Button disabled | Handler guarded, both server error kinds handled |
| Communication: commits or NOTES.md explain trade-offs | 1 | Clear enough to follow | Names trade-offs, such as when a form library would pay off |

A pass is 8 or more for senior.
