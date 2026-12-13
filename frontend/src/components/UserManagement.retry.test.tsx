import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import UserManagement from './UserManagement';
import { userService } from '../services/userService';

// Task R-06: the Users page retries transient load failures (after 500 ms, then 1000 ms) and
// shows an inline error with Retry when loading finally fails. These tests use real timers.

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
];
const networkError = () => Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
const httpError = (status: number) => Object.assign(new Error(`Request failed with status code ${status}`), { response: { status } });
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

jest.setTimeout(10_000);

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

function renderPage() {
  return render(
    <MemoryRouter>
      <UserManagement />
    </MemoryRouter>
  );
}

test('transient failures are retried and the users appear without an error', async () => {
  mocked.getAllUsers
    .mockRejectedValueOnce(networkError())
    .mockRejectedValueOnce(httpError(503))
    .mockResolvedValueOnce(users);

  renderPage();

  expect(await screen.findByText('Sarah Johnson', undefined, { timeout: 4000 })).toBeInTheDocument();
  expect(mocked.getAllUsers).toHaveBeenCalledTimes(3);
  expect(screen.queryByText(/couldn't load users/i)).not.toBeInTheDocument();
});

test('after the last retry fails, an inline error offers Retry, which loads again', async () => {
  mocked.getAllUsers.mockRejectedValue(networkError());

  renderPage();

  const message = await screen.findByText(/couldn't load users/i, undefined, { timeout: 4000 });
  expect(message.closest('[role="alert"]')).not.toBeNull();
  expect(mocked.getAllUsers).toHaveBeenCalledTimes(3);

  mocked.getAllUsers.mockReset();
  mocked.getAllUsers.mockResolvedValue(users);
  userEvent.click(screen.getByRole('button', { name: 'Retry' }));

  expect(await screen.findByText('John Smith')).toBeInTheDocument();
  expect(screen.queryByText(/couldn't load users/i)).not.toBeInTheDocument();
  expect(mocked.getAllUsers).toHaveBeenCalledTimes(1);
});

test('a client error such as 401 is not retried', async () => {
  mocked.getAllUsers.mockRejectedValue(httpError(401));

  renderPage();

  await screen.findByText(/couldn't load users/i, undefined, { timeout: 1000 });
  await sleep(700);
  expect(mocked.getAllUsers).toHaveBeenCalledTimes(1);
});

test('leaving the page stops the retries', async () => {
  mocked.getAllUsers.mockRejectedValue(networkError());

  const view = renderPage();
  // The first retry runs after 500 ms; leave during the 1000 ms wait before the second.
  await waitFor(() => expect(mocked.getAllUsers).toHaveBeenCalledTimes(2), { timeout: 1500 });
  view.unmount();

  await sleep(1500);
  expect(mocked.getAllUsers).toHaveBeenCalledTimes(2);
});
