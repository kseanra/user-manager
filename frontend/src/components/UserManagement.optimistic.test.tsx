import React from 'react';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import UserManagement from './UserManagement';
import { userService } from '../services/userService';

// Task R-03: optimistic delete and rename with rollback.

jest.mock('../services/userService', () => ({
  userService: {
    getAllUsers: jest.fn(),
    getUserById: jest.fn(),
    createUser: jest.fn(),
    updateUser: jest.fn(),
    deleteUser: jest.fn(),
  },
}));

const mocked = userService as jest.Mocked<typeof userService>;

const users = [
  { id: 1, name: 'John Smith' },
  { id: 2, name: 'Sarah Johnson' },
  { id: 3, name: 'Mike Davis' },
  { id: 4, name: 'Lisa Wilson' },
];

/** A promise the test resolves or rejects when it chooses. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  jest.clearAllMocks();
  mocked.getAllUsers.mockResolvedValue(users.map((u) => ({ ...u })));
  jest.spyOn(window, 'confirm').mockReturnValue(true);
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

async function renderPage() {
  render(
    <MemoryRouter>
      <UserManagement />
    </MemoryRouter>
  );
  await screen.findByText('John Smith');
}

/**
 * The names in the table body, in order. `hidden: true` because MUI hides the page from
 * assistive technology while the dialog is open or closing.
 */
function shownNames(): string[] {
  const table = screen.getByRole('table', { hidden: true });
  const rows = within(table).getAllByRole('row', { hidden: true }).slice(1);
  return rows.map((row) => within(row).getAllByRole('cell', { hidden: true })[1]?.textContent ?? '');
}

async function rename(from: string, to: string) {
  userEvent.click(screen.getByRole('button', { name: `Edit ${from}` }));
  const input = await screen.findByLabelText('Name');
  userEvent.clear(input);
  userEvent.type(input, to);
  userEvent.click(screen.getByRole('button', { name: /submit/i }));
}

test('delete removes the row at once, before the API answers', async () => {
  const call = deferred<void>();
  mocked.deleteUser.mockReturnValue(call.promise);
  await renderPage();

  userEvent.click(screen.getByRole('button', { name: 'Delete Mike Davis' }));

  expect(mocked.deleteUser).toHaveBeenCalledWith(3);
  expect(shownNames()).toEqual(['John Smith', 'Sarah Johnson', 'Lisa Wilson']);

  await act(async () => call.resolve());
  expect(shownNames()).toEqual(['John Smith', 'Sarah Johnson', 'Lisa Wilson']);
});

test('a successful delete does not reload the whole list', async () => {
  mocked.deleteUser.mockResolvedValue();
  await renderPage();

  userEvent.click(screen.getByRole('button', { name: 'Delete Sarah Johnson' }));
  await waitFor(() => expect(mocked.deleteUser).toHaveBeenCalledTimes(1));

  expect(mocked.getAllUsers).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(/loading users/i)).not.toBeInTheDocument();
});

test('a failed delete puts the row back in its old place and says so', async () => {
  const call = deferred<void>();
  mocked.deleteUser.mockReturnValue(call.promise);
  await renderPage();

  userEvent.click(screen.getByRole('button', { name: 'Delete Sarah Johnson' }));
  expect(screen.queryByText('Sarah Johnson')).not.toBeInTheDocument();

  await act(async () => call.reject(new Error('Network Error')));

  expect(await screen.findByText(/couldn't delete sarah johnson/i)).toBeInTheDocument();
  expect(shownNames()).toEqual(['John Smith', 'Sarah Johnson', 'Mike Davis', 'Lisa Wilson']);
});

test('rename closes the dialog and shows the new name at once', async () => {
  const call = deferred<{ id: number; name: string }>();
  mocked.updateUser.mockReturnValue(call.promise);
  await renderPage();

  await rename('Mike Davis', 'Mike Dawson');

  expect(mocked.updateUser).toHaveBeenCalledWith({ id: 3, name: 'Mike Dawson' });
  expect(shownNames()).toEqual(['John Smith', 'Sarah Johnson', 'Mike Dawson', 'Lisa Wilson']);
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

  await act(async () => call.resolve({ id: 3, name: 'Mike Dawson' }));
  expect(shownNames()).toEqual(['John Smith', 'Sarah Johnson', 'Mike Dawson', 'Lisa Wilson']);
  expect(mocked.getAllUsers).toHaveBeenCalledTimes(1);
});

test('a failed rename brings the old name back and says so', async () => {
  const call = deferred<{ id: number; name: string }>();
  mocked.updateUser.mockReturnValue(call.promise);
  await renderPage();

  await rename('Lisa Wilson', 'Lisa Brown');
  expect(shownNames()).toContain('Lisa Brown');

  await act(async () => call.reject(new Error('Network Error')));

  expect(await screen.findByText(/couldn't rename lisa wilson/i)).toBeInTheDocument();
  expect(shownNames()).toEqual(['John Smith', 'Sarah Johnson', 'Mike Davis', 'Lisa Wilson']);
});
