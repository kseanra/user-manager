import React, { useState, useEffect, useRef } from 'react';
import {
  Container,
  Typography,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  IconButton,
  Box,
  Alert,
  Snackbar,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
} from '@mui/icons-material';
import { User, CreateUserRequest } from '../types/User';
import { userService } from '../services/userService';
import { positionsOf, withName, withoutUser, withRestoredUser } from './optimisticUsers';

const UserManagement: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');
  
  // Dialog states
  const [edituser, setEditUser] = useState<boolean>(false);
  const [request, setRequest] = useState<User>({id: 0, name:""});
  const [openDialog, setOpenDialog] = useState<boolean>(false);
  const [name, setName] = useState<string>("");

  // Ids of users whose rename is still being saved: their row is busy and its buttons disabled.
  const [savingIds, setSavingIds] = useState<ReadonlySet<number>>(new Set());
  // Each user's position in the last list from the server, so a failed delete can put the row
  // back where it was even if other rows have been deleted since.
  const positions = useRef<Map<number, number>>(new Map());

  // Load users on component mount
  useEffect(() => {
   loadUsers();
  }, []);

  const loadUsers = async () => {
    try {
      setLoading(true);
      const users = await userService.getAllUsers();
      positions.current = positionsOf(users);
      setUsers(users);
      setError('');
    } catch (err) {
      setError('Failed to load users. Make sure the API server is running.');
      console.error('Error loading users:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (user?: User) => {
    setEditUser(user? true : false);
    if(user) {
      setName(user.name);
      setRequest(user);
    }
    else {
      setName("");
      setRequest({id:0 ,name:""});
    }
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setEditUser(false);
    setOpenDialog(false);
  };

  const markSaving = (id: number, saving: boolean) =>
    setSavingIds((prev) => {
      const next = new Set(prev);
      if (saving) next.add(id);
      else next.delete(id);
      return next;
    });

  /** Optimistic rename: show the new name now, put the old one back if the save fails. */
  const renameUser = async (id: number, newName: string) => {
    const before = users.find((u) => u.id === id);
    if (!before) return;

    setUsers((prev) => withName(prev, id, newName));
    markSaving(id, true);
    try {
      const saved = await userService.updateUser({ id, name: newName });
      // The API may answer with an empty body; only trust a real user object.
      if (saved && typeof saved === 'object' && saved.id === id) {
        setUsers((prev) => withName(prev, id, saved.name, newName));
      }
    } catch (err) {
      // Only undo our own change: if the name is no longer the one we set, leave it alone.
      setUsers((prev) => withName(prev, id, before.name, newName));
      setError(`Couldn't rename ${before.name}. The old name is back.`);
      console.error('Error renaming user:', err);
    } finally {
      markSaving(id, false);
    }
  };

  const createUser = async (newName: string) => {
    try {
      const createData: CreateUserRequest = { name: newName };
      await userService.createUser(createData);
      handleCloseDialog();
      await loadUsers();
    } catch (err) {
      setError('Failed to save user');
      console.error('Error saving user:', err);
    }
  };

  const handleSubmit = async () => {
    const newName = request.name.trim();
    if (edituser) {
      handleCloseDialog();
      await renameUser(request.id, newName);
    } else {
      await createUser(newName);
    }
  };

  /** Optimistic delete: remove the row now, put it back in place if the delete fails. */
  const handleDeleteUser = async (user: User) => {
    if (!window.confirm(`Are you sure you want to delete ${user.name}?`)) return;

    setUsers((prev) => withoutUser(prev, user.id));
    try {
      await userService.deleteUser(user.id);
    } catch (err) {
      setUsers((prev) => withRestoredUser(prev, user, positions.current));
      setError(`Couldn't delete ${user.name}. They have been restored.`);
      console.error('Error deleting user:', err);
    }
  };

  const handleCloseAlert = () => {
    setError('');
    setSuccess('');
  };

  if (loading) {
    return (
      <Container>
        <Typography variant="h6" sx={{ mt: 4 }}>
          Loading users...
        </Typography>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" component="h1">
          User Management
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}>
          Add User
        </Button>
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>ID</TableCell>
              <TableCell>Name</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {users.length === 0 ? (
              <TableRow>
                <TableCell colSpan={3} align="center">
                  No users found. Add a user to get started.
                </TableCell>
              </TableRow>
            ) : (
              users.map(user => {
                const saving = savingIds.has(user.id);
                return (
                <TableRow key={user.id} aria-busy={saving}>
                  <TableCell>{user.id}</TableCell>
                  <TableCell>{user.name}</TableCell>
                  <TableCell align="right">
                    <IconButton
                      color="primary"
                      aria-label={`Edit ${user.name}`}
                      disabled={saving}
                      onClick={() => handleOpenDialog(user)}
                      size="small"
                    >
                      <EditIcon />
                    </IconButton>
                    <IconButton
                      color="error"
                      aria-label={`Delete ${user.name}`}
                      disabled={saving}
                      onClick={() => handleDeleteUser(user)}
                      size="small"
                    >
                      <DeleteIcon />
                    </IconButton>
                  </TableCell>
                </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Add/Edit User Dialog */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle>
          {'Edit/Add User'}
        </DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Name"
            fullWidth
            value={request.name ?? ""}
            variant="outlined"
            onChange={(e) =>{
              setRequest({id: request.id, name: e.target.value});
            }}
            sx={{ mt: 2 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button onClick={handleSubmit} variant="contained">
            {"Submit"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Success/Error Snackbars */}
      <Snackbar
        open={!!error}
        autoHideDuration={6000}
        onClose={handleCloseAlert}
      >
        <Alert onClose={handleCloseAlert} severity="error" sx={{ width: '100%' }}>
          {error}
        </Alert>
      </Snackbar>

      <Snackbar
        open={!!success}
        autoHideDuration={4000}
        onClose={handleCloseAlert}
      >
        <Alert onClose={handleCloseAlert} severity="success" sx={{ width: '100%' }}>
          {success}
        </Alert>
      </Snackbar>
    </Container>
  );
};

export default UserManagement;