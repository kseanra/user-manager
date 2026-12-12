// Extra edge-case tests used when reviewing R-01. They are not on the task branch.
import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import UserDetail from './UserDetail';
import { userService } from '../services/userService';

jest.mock('../services/userService', () => ({
  userService: { getUserById: jest.fn() },
}));

const getUserById = userService.getUserById as jest.Mock;

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/users/:id" element={<UserDetail />} />
      </Routes>
    </MemoryRouter>
  );
}

afterEach(() => getUserById.mockReset());

test('an empty 200 response counts as not found', async () => {
  getUserById.mockResolvedValue(null);
  renderAt('/users/42');
  expect(await screen.findByText(/user not found/i)).toBeInTheDocument();
});

test('an id that is not a positive number shows not found without calling the API', async () => {
  renderAt('/users/abc');
  expect(await screen.findByText(/user not found/i)).toBeInTheDocument();
  expect(getUserById).not.toHaveBeenCalled();
});

test('a server error shows an error message, not "not found"', async () => {
  getUserById.mockRejectedValue({ isAxiosError: true, response: { status: 500 } });
  renderAt('/users/1');
  expect(await screen.findByRole('alert')).toHaveTextContent(/could not load/i);
  expect(screen.queryByText(/user not found/i)).not.toBeInTheDocument();
});

test('shows a loading indicator while the request runs', () => {
  getUserById.mockReturnValue(new Promise(() => {}));
  renderAt('/users/1');
  expect(screen.getByLabelText(/loading user/i)).toBeInTheDocument();
});
