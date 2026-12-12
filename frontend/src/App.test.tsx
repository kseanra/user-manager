import React from 'react';
import { render, screen } from '@testing-library/react';
import App from './App';

jest.mock('./services/userService', () => ({
  userService: {
    getAllUsers: jest.fn().mockResolvedValue([]),
    getUserById: jest.fn(),
    createUser: jest.fn(),
    updateUser: jest.fn(),
    deleteUser: jest.fn(),
  },
}));

test('renders the app header', async () => {
  render(<App />);
  expect(await screen.findByText('User Manager')).toBeInTheDocument();
});
