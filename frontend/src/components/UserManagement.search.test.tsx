import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import UserManagement from './UserManagement';
import { userService } from '../services/userService';

jest.mock('../services/userService', () => ({
  userService: {
    getAllUsers: jest.fn(),
    createUser: jest.fn(),
    updateUser: jest.fn(),
    deleteUser: jest.fn(),
  },
}));

// 12 users: "User 01" ... "User 12", plus two that the search tests look for.
const users = [
  ...Array.from({ length: 10 }, (_, i) => ({ id: i + 1, name: `User ${String(i + 1).padStart(2, '0')}` })),
  { id: 11, name: 'Sarah Johnson' },
  { id: 12, name: 'John Smith' },
];

async function renderPage() {
  (userService.getAllUsers as jest.Mock).mockResolvedValue(users);
  render(
    <MemoryRouter>
      <UserManagement />
    </MemoryRouter>
  );
  await screen.findByText('User 01');
}

/** The names in the table body, in order. */
function shownNames(): string[] {
  const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
  return rows.map((row) => within(row).getAllByRole('cell')[1]?.textContent ?? '');
}

test('shows 5 users per page to start with', async () => {
  await renderPage();
  expect(shownNames()).toEqual(['User 01', 'User 02', 'User 03', 'User 04', 'User 05']);
  expect(screen.getByText(/1–5 of 12/)).toBeInTheDocument();
});

test('the next-page button shows the next 5 users', async () => {
  await renderPage();
  await userEvent.click(screen.getByRole('button', { name: /next page/i }));
  expect(shownNames()).toEqual(['User 06', 'User 07', 'User 08', 'User 09', 'User 10']);
});

test('search filters by name, ignoring case', async () => {
  await renderPage();
  await userEvent.type(screen.getByLabelText(/search by name/i), 'JOHN');
  // "Sarah Johnson" and "John Smith" both contain "john".
  expect(await screen.findByText('John Smith')).toBeInTheDocument();
  expect(shownNames()).toEqual(['Sarah Johnson', 'John Smith']);
  expect(screen.getByText(/1–2 of 2/)).toBeInTheDocument();
});

test('a search with no matches shows a message', async () => {
  await renderPage();
  await userEvent.type(screen.getByLabelText(/search by name/i), 'zzz');
  expect(await screen.findByText(/no users match/i)).toBeInTheDocument();
});
