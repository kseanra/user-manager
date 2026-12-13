import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

// Task R-06: a render error on one page is contained, and navigating away recovers.

jest.mock('./services/userService', () => ({
  userService: {
    getAllUsers: jest.fn(),
    getUserById: jest.fn(),
    createUser: jest.fn(),
    updateUser: jest.fn(),
    deleteUser: jest.fn(),
  },
}));

jest.mock('./components/About', () => () => {
  throw new Error('About page crashed');
});

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const { userService } = jest.requireMock('./services/userService');
  userService.getAllUsers.mockResolvedValue([]);
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('a crashing page shows the fallback under the header, and navigation resets it', async () => {
  window.history.pushState({}, '', '/about');
  render(<App />);

  expect(await screen.findByText('Something went wrong.')).toBeInTheDocument();
  expect(screen.getByText('User Manager')).toBeInTheDocument();

  userEvent.click(screen.getByRole('button', { name: 'Dashboard' }));

  expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
  expect(screen.queryByText('Something went wrong.')).not.toBeInTheDocument();
});
