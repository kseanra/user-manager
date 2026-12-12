import React, { useState, useEffect, useMemo } from 'react';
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
  TablePagination,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
} from '@mui/icons-material';
import { User, CreateUserRequest, UpdateUserRequest } from '../types/User';
import { userService } from '../services/userService';
import { useDebouncedValue } from '../hooks/useDebouncedValue';

const SEARCH_DELAY_MS = 300;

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

  // Search and paging. The visible rows are derived from these, never stored.
  const [search, setSearch] = useState<string>('');
  const [page, setPage] = useState<number>(0);
  const [rowsPerPage, setRowsPerPage] = useState<number>(5);
  const query = useDebouncedValue(search.trim().toLowerCase(), SEARCH_DELAY_MS);

  const filteredUsers = useMemo(
    () => (query ? users.filter((u) => (u.name ?? '').toLowerCase().includes(query)) : users),
    [users, query]
  );

  // A new search starts again from the first page.
  useEffect(() => {
    setPage(0);
  }, [query]);

  // Keep the page in range, for example after deleting the last row of the last page.
  const lastPage = Math.max(0, Math.ceil(filteredUsers.length / rowsPerPage) - 1);
  const currentPage = Math.min(page, lastPage);
  const pageUsers = filteredUsers.slice(currentPage * rowsPerPage, (currentPage + 1) * rowsPerPage);

  // Load users on component mount
  useEffect(() => {
   loadUsers();
  }, []);

  const loadUsers = async () => {
    try {
      setLoading(true);
      var users = await userService.getAllUsers();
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

  const handleSubmit = async () => {
    
    try {
      if(request) {
        if(edituser){
          const updateData: UpdateUserRequest = {
            id: request.id,
            name: request.name.trim(),
          };
          await userService.updateUser(updateData);
        } else {
          const createData: CreateUserRequest = {
            name: request.name.trim(),
          };
          await userService.createUser(createData);
        }
      }
      handleCloseDialog();
      await loadUsers();
    } catch (err) {
      setError("Failed to save user");
      console.error('Error saving user:', err);
    }
  };

  const handleDeleteUser = async (userId: number) => {
    if (window.confirm('Are you sure you want to delete this user?')) {
      try {
        await userService.deleteUser(userId);
        loadUsers();
      } catch (err) {
        setError('Failed to delete user');
        console.error('Error deleting user:', err);
      }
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

      <TextField
        label="Search by name"
        size="small"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        sx={{ mb: 2, width: 320 }}
      />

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
            {pageUsers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={3} align="center">
                  {users.length === 0
                    ? 'No users found. Add a user to get started.'
                    : 'No users match your search.'}
                </TableCell>
              </TableRow>
            ) : (
              pageUsers.map(user => 
                <TableRow key={user.id}>
                  <TableCell>{user.id}</TableCell>
                  <TableCell>{user.name}</TableCell>
                  <TableCell align="right">
                    <IconButton
                      color="primary"
                      onClick={() => handleOpenDialog(user)}
                      size="small"
                    >
                      <EditIcon />
                    </IconButton>
                    <IconButton
                      color="error"
                      onClick={() => handleDeleteUser(user.id)}
                      size="small"
                    >
                      <DeleteIcon />
                    </IconButton>
                  </TableCell>
                </TableRow>
                
              )
            )}
          </TableBody>
        </Table>
        <TablePagination
          component="div"
          count={filteredUsers.length}
          page={currentPage}
          rowsPerPage={rowsPerPage}
          rowsPerPageOptions={[5, 10]}
          onPageChange={(_, newPage) => setPage(newPage)}
          onRowsPerPageChange={(e) => {
            setRowsPerPage(Number(e.target.value));
            setPage(0);
          }}
        />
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