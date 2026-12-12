// Extra edge-case tests used when reviewing R-02. They are not on the task branch.
import React from 'react';
import { act, render, screen, within, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import UserManagement from './UserManagement';
import { userService } from '../services/userService';

jest.mock('../services/userService', () => ({
  userService: { getAllUsers: jest.fn(), createUser: jest.fn(), updateUser: jest.fn(), deleteUser: jest.fn() },
}));

const users = Array.from({ length: 12 }, (_, i) => ({ id: i + 1, name: `User ${String(i + 1).padStart(2, '0')}` }));

async function renderPage() {
  (userService.getAllUsers as jest.Mock).mockResolvedValue(users);
  render(<MemoryRouter><UserManagement /></MemoryRouter>);
  await screen.findByText('User 01');
}

function shownNames(): string[] {
  return within(screen.getByRole('table')).getAllByRole('row').slice(1)
    .map((row) => within(row).getAllByRole('cell')[1]?.textContent ?? '');
}

afterEach(() => jest.useRealTimers());

test('does not filter before 300 ms have passed', async () => {
  await renderPage();
  jest.useFakeTimers();
  fireEvent.change(screen.getByLabelText(/search by name/i), { target: { value: '12' } });
  act(() => { jest.advanceTimersByTime(250); });
  expect(shownNames()).toHaveLength(5);
  act(() => { jest.advanceTimersByTime(100); });
  expect(shownNames()).toEqual(['User 12']);
});

test('a new search goes back to page 1', async () => {
  await renderPage();
  await userEvent.click(screen.getByRole('button', { name: /next page/i }));
  await userEvent.type(screen.getByLabelText(/search by name/i), 'user');
  expect(await screen.findByText('User 01')).toBeInTheDocument();
  expect(screen.getByText(/1–5 of 12/)).toBeInTheDocument();
});

test('trims spaces around the search text', async () => {
  await renderPage();
  await userEvent.type(screen.getByLabelText(/search by name/i), '  user 03  ');
  expect(await screen.findByText(/1–1 of 1/)).toBeInTheDocument();
});

test('10 rows per page shows 10 rows', async () => {
  await renderPage();
  fireEvent.mouseDown(screen.getByRole('combobox'));
  await userEvent.click(await screen.findByRole('option', { name: '10' }));
  expect(shownNames()).toHaveLength(10);
});
