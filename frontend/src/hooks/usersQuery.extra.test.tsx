import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { useUsersQuery, invalidateUsers, resetUsersCache } from './usersQuery';
import { userService } from '../services/userService';

// Task R-05: extra edge cases used when reviewing.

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

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function Probe({ id }: { id: string }) {
  const { data, error, isLoading, isFetching } = useUsersQuery();
  const parts = [isLoading ? 'loading' : (data ?? []).map((u) => u.name).join(', ')];
  if (error) parts.push('[error]');
  if (isFetching) parts.push('[fetching]');
  return <div data-testid={id}>{parts.join(' ')}</div>;
}

beforeEach(() => {
  jest.clearAllMocks();
  resetUsersCache();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(window, 'confirm').mockReturnValue(true);
  mocked.getAllUsers.mockResolvedValue(users.map((u) => ({ ...u })));
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('resetUsersCache drops a response that is still on its way', async () => {
  const slow = deferred<typeof users>();
  mocked.getAllUsers.mockReturnValueOnce(slow.promise);
  const view = render(<Probe id="a" />);
  view.unmount();

  act(() => resetUsersCache());
  await act(async () => slow.resolve([{ id: 7, name: 'Should Not Appear' }]));

  render(<Probe id="b" />);
  await waitFor(() => expect(screen.getByTestId('b')).toHaveTextContent(/^John Smith, Sarah Johnson$/));
  expect(mocked.getAllUsers).toHaveBeenCalledTimes(2);
});

test('an error is not cached: the next component to mount tries again', async () => {
  mocked.getAllUsers.mockRejectedValueOnce(new Error('Network Error'));
  const first = render(<Probe id="a" />);
  await waitFor(() => expect(screen.getByTestId('a')).toHaveTextContent('[error]'));
  expect(screen.getByTestId('a')).not.toHaveTextContent('loading');
  first.unmount();

  render(<Probe id="b" />);
  await waitFor(() => expect(screen.getByTestId('b')).toHaveTextContent(/^John Smith, Sarah Johnson$/));
  expect(mocked.getAllUsers).toHaveBeenCalledTimes(2);
});

test('invalidating with no subscribers fetches nothing until a component mounts', async () => {
  const first = render(<Probe id="a" />);
  await waitFor(() => expect(screen.getByTestId('a')).toHaveTextContent('John Smith'));
  first.unmount();

  await act(async () => {
    await invalidateUsers();
  });
  expect(mocked.getAllUsers).toHaveBeenCalledTimes(1);

  render(<Probe id="b" />);
  await waitFor(() => expect(mocked.getAllUsers).toHaveBeenCalledTimes(2));
});

test('a background refetch reports isFetching without going back to loading', async () => {
  render(<Probe id="a" />);
  await waitFor(() => expect(screen.getByTestId('a')).toHaveTextContent(/^John Smith, Sarah Johnson$/));

  const next = deferred<typeof users>();
  mocked.getAllUsers.mockReturnValueOnce(next.promise);
  let done!: Promise<void>;
  act(() => {
    done = invalidateUsers();
  });
  expect(screen.getByTestId('a')).toHaveTextContent('John Smith, Sarah Johnson [fetching]');

  await act(async () => {
    next.resolve([{ id: 1, name: 'John Smith' }]);
    await done;
  });
  expect(screen.getByTestId('a')).toHaveTextContent(/^John Smith$/);
});

test('switching from the Dashboard to Users and back makes a single request', async () => {
  window.history.pushState({}, '', '/dashboard');
  render(<App />);
  await screen.findByText('Total Users');

  userEvent.click(screen.getByRole('button', { name: 'Users' }));
  expect(await screen.findByText('Sarah Johnson')).toBeInTheDocument();
  expect(screen.queryByText('Loading users...')).not.toBeInTheDocument();

  userEvent.click(screen.getByRole('button', { name: 'Dashboard' }));
  await screen.findByText('Total Users');
  expect(mocked.getAllUsers).toHaveBeenCalledTimes(1);
});
