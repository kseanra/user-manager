import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
        <Route path="/users" element={<div>Users list page</div>} />
      </Routes>
    </MemoryRouter>
  );
}

afterEach(() => getUserById.mockReset());

test('shows the user returned by the API', async () => {
  getUserById.mockResolvedValue({ id: 2, name: 'Sarah Johnson' });
  renderAt('/users/2');

  expect(await screen.findByText('Sarah Johnson')).toBeInTheDocument();
  expect(getUserById).toHaveBeenCalledWith(2);
});

test('shows "User not found" when the API answers 404', async () => {
  getUserById.mockRejectedValue({ isAxiosError: true, response: { status: 404 } });
  renderAt('/users/99');

  expect(await screen.findByText(/user not found/i)).toBeInTheDocument();
});

test('Back goes to the users list', async () => {
  getUserById.mockResolvedValue({ id: 1, name: 'John Smith' });
  renderAt('/users/1');

  await screen.findByText('John Smith');
  await userEvent.click(screen.getByRole('button', { name: /back/i }));
  expect(await screen.findByText('Users list page')).toBeInTheDocument();
});
