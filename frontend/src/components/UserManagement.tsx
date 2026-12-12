import React, { useState, useEffect } from 'react';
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

      {/* TODO(task R-02): filter the table by this search box. See TASK.md. */}
      <TextField
        label="Search by name"
        size="small"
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
            {users.length === 0 ? (
              <TableRow>
                <TableCell colSpan={3} align="center">
                  No users found. Add a user to get started.
                </TableCell>
              </TableRow>
            ) : (
              users.map(user => 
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
        {/* TODO(task R-02): wire up paging. Today it always shows page 1 and every row. */}
        <TablePagination
          component="div"
          count={users.length}
          page={0}
          rowsPerPage={5}
          rowsPerPageOptions={[5, 10]}
          onPageChange={() => {}}
          onRowsPerPageChange={() => {}}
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