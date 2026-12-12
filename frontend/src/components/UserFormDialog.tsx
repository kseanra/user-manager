import React, { useRef, useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material';
import { User } from '../types/User';
import { serverNameError, validateUserName } from './userNameRules';

interface UserFormDialogProps {
  open: boolean;
  /** The user being edited, or undefined to add a new one. */
  user?: User;
  /** Everyone on the page, for the "name already exists" rule. */
  existingUsers: User[];
  /** Saves the trimmed name. Throw (reject) to keep the dialog open and show the error. */
  onSave: (name: string) => Promise<void>;
  onClose: () => void;
}

/**
 * The Add/Edit user form. The parent gives it a new `key` each time it opens, so every opening
 * starts from a clean slate without effects that reset state by hand.
 */
const UserFormDialog: React.FC<UserFormDialogProps> = ({ open, user, existingUsers, onSave, onClose }) => {
  const [value, setValue] = useState(user?.name ?? '');
  const [touched, setTouched] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // A ref, not state, guards against a double submit: two clicks in the same frame both see
  // `saving === false` in their closures, but they share the ref.
  const inFlight = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Derived on every render from the value: never stored, so it can't go stale.
  const clientError = validateUserName(value, existingUsers, user?.id);
  const shownError = serverError ?? (touched ? clientError : null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (inFlight.current) return;

    setTouched(true);
    if (clientError) {
      inputRef.current?.focus();
      return;
    }

    inFlight.current = true;
    setSaving(true);
    setFormError(null);
    try {
      await onSave(value.trim());
    } catch (err) {
      const nameError = serverNameError(err);
      if (nameError) {
        setServerError(nameError);
        inputRef.current?.focus();
      } else {
        setFormError("Couldn't save the user. Try again.");
      }
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="sm" fullWidth>
      {/* noValidate: our rules and messages replace the browser's built-in bubbles. */}
      <Box component="form" noValidate onSubmit={handleSubmit}>
        <DialogTitle>{user ? 'Edit user' : 'Add user'}</DialogTitle>
        <DialogContent>
          {formError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {formError}
            </Alert>
          )}
          <TextField
            autoFocus
            required
            margin="dense"
            label="Name"
            fullWidth
            variant="outlined"
            inputRef={inputRef}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setServerError(null);
            }}
            onBlur={() => setTouched(true)}
            error={Boolean(shownError)}
            helperText={shownError || undefined}
            sx={{ mt: 2 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={saving}>
            {saving ? 'Saving…' : 'Submit'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
};

export default UserFormDialog;
