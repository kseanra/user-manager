import axios from 'axios';
import { User, CreateUserRequest, UpdateUserRequest } from '../types/User';

// Use relative URL when in production (served from same server)
// Use absolute URL when in development (separate servers)
const API_BASE_URL = process.env.NODE_ENV === 'production' 
  ? '/api' 
  : 'http://localhost:5226/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const userService = {
  // Get all users
  getAllUsers: async (): Promise<User[]> => {
    var response = await api.get<User[]>("/users")
    return response.data;
  },

  // Get user by ID
  // TODO(task R-01): call GET /api/users/{id}. This promise never resolves.
  getUserById: async (id: number): Promise<User> => {
    return new Promise(() => {});
  },

  // Create new user
  createUser: async (user: CreateUserRequest): Promise<User> => {
     var response = await api.post<User>("/users", user);
     return response.data;
  },

  // Update user
  updateUser: async (user: UpdateUserRequest): Promise<User> => {
     var response = await api.put<User>("/users", user);
     return response.data;
  },

  // Delete user
  deleteUser: async (id: number): Promise<void> => {
    await api.delete(`/users?id=${id}`);
  },
};

export default api;