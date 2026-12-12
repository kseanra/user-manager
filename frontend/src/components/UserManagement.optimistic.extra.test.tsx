import React from 'react';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import UserManagement from './UserManagement';
import { userService } from '../services/userService';

// Task R-03: extra edge-case tests used when reviewing.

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


test('two deletes in flight: only the failed one comes back, in its old place', async () => {
  const first = deferred<void>();
  const second = deferred<void>();
  mocked.deleteUser.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
  await renderPage();

  userEvent.click(screen.getByRole('button', { name: 'Delete Sarah Johnson' }));
  userEvent.click(screen.getByRole('button', { name: 'Delete Mike Davis' }));
  expect(shownNames()).toEqual(['John Smith', 'Lisa Wilson']);

  await act(async () => first.reject(new Error('500')));
  expect(shownNames()).toEqual(['John Smith', 'Sarah Johnson', 'Lisa Wilson']);

  await act(async () => second.resolve());
  expect(shownNames()).toEqual(['John Smith', 'Sarah Johnson', 'Lisa Wilson']);
});

test('a failed rename does not bring back a user deleted meanwhile', async () => {
  const save = deferred<{ id: number; name: string }>();
  mocked.updateUser.mockReturnValue(save.promise);
  mocked.deleteUser.mockResolvedValue();
  await renderPage();

  await rename('John Smith', 'Jon Smith');
  userEvent.click(screen.getByRole('button', { name: 'Delete Lisa Wilson', hidden: true }));
  await waitFor(() => expect(mocked.deleteUser).toHaveBeenCalledWith(4));

  await act(async () => save.reject(new Error('500')));
  expect(shownNames()).toEqual(['John Smith', 'Sarah Johnson', 'Mike Davis']);
});

test('a failed rename keeps another rename that succeeded', async () => {
  const slow = deferred<{ id: number; name: string }>();
  mocked.updateUser
    .mockReturnValueOnce(slow.promise)
    .mockResolvedValueOnce({ id: 2, name: 'Sarah Jones' });
  await renderPage();

  await rename('John Smith', 'Jon Smith');
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  await rename('Sarah Johnson', 'Sarah Jones');
  await waitFor(() => expect(mocked.updateUser).toHaveBeenCalledTimes(2));

  await act(async () => slow.reject(new Error('500')));
  expect(shownNames()).toEqual(['John Smith', 'Sarah Jones', 'Mike Davis', 'Lisa Wilson']);
});

test('the row is busy and its buttons are disabled while the rename is saved', async () => {
  const save = deferred<{ id: number; name: string }>();
  mocked.updateUser.mockReturnValue(save.promise);
  await renderPage();

  await rename('Mike Davis', 'Mike Dawson');
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

  const row = screen.getByText('Mike Dawson').closest('tr')!;
  expect(row).toHaveAttribute('aria-busy', 'true');
  expect(screen.getByRole('button', { name: 'Edit Mike Dawson' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Delete Mike Dawson' })).toBeDisabled();

  await act(async () => save.resolve({ id: 3, name: 'Mike Dawson' }));
  expect(row).not.toHaveAttribute('aria-busy', 'true');
  expect(screen.getByRole('button', { name: 'Edit Mike Dawson' })).toBeEnabled();
});

test('a successful rename shows the name the server returned', async () => {
  mocked.updateUser.mockResolvedValue({ id: 3, name: 'Mike Dawson (verified)' });
  await renderPage();

  await rename('Mike Davis', 'Mike Dawson');

  expect(await screen.findByText('Mike Dawson (verified)')).toBeInTheDocument();
});

test('an empty response body keeps the new name', async () => {
  // Today's PUT /api/users answers 200 with no body, so the service resolves with ''.
  mocked.updateUser.mockResolvedValue('' as unknown as { id: number; name: string });
  await renderPage();

  await rename('Mike Davis', 'Mike Dawson');
  await waitFor(() => expect(mocked.updateUser).toHaveBeenCalled());
  await act(async () => {});

  expect(shownNames()).toEqual(['John Smith', 'Sarah Johnson', 'Mike Dawson', 'Lisa Wilson']);
});

test('cancelling the confirm leaves the row and calls nothing', async () => {
  (window.confirm as jest.Mock).mockReturnValue(false);
  await renderPage();

  userEvent.click(screen.getByRole('button', { name: 'Delete John Smith' }));

  expect(mocked.deleteUser).not.toHaveBeenCalled();
  expect(shownNames()).toHaveLength(4);
});
