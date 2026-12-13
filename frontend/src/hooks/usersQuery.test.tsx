import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useUsersQuery, invalidateUsers, resetUsersCache, STALE_TIME_MS } from './usersQuery';
import { userService } from '../services/userService';
import UserManagement from '../components/UserManagement';
import Dashboard from '../components/Dashboard';

// Task R-05: a shared users query with caching, deduplication and race-safe refetching.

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

/** Shows what the hook returns as plain text. */
function Probe({ id }: { id: string }) {
  const { data, error, isLoading } = useUsersQuery();
  let text = isLoading ? 'loading' : (data ?? []).map((u) => u.name).join(', ');
  if (error) text += ' [error]';
  return <div data-testid={id}>{text}</div>;
}

let now = 1_000_000;

beforeEach(() => {
  jest.clearAllMocks();
  resetUsersCache();
  now = 1_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  jest.spyOn(window, 'confirm').mockReturnValue(true);
  jest.spyOn(console, 'error').mockImplementation(() => {});
  mocked.getAllUsers.mockResolvedValue(users.map((u) => ({ ...u })));
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('components that mount together share one request', async () => {
  render(
    <>
      <Probe id="a" />
      <Probe id="b" />
      <Probe id="c" />
    </>
  );

  expect(screen.getByTestId('a')).toHaveTextContent('loading');
  await waitFor(() => expect(screen.getByTestId('c')).toHaveTextContent('John Smith, Sarah Johnson'));
  expect(screen.getByTestId('a')).toHaveTextContent('John Smith, Sarah Johnson');
  expect(mocked.getAllUsers).toHaveBeenCalledTimes(1);
});

test('a component that mounts while the data is fresh gets it at once, with no request', async () => {
  const first = render(<Probe id="a" />);
  await waitFor(() => expect(screen.getByTestId('a')).toHaveTextContent('John Smith'));
  first.unmount();

  now += STALE_TIME_MS - 1000;
  render(<Probe id="b" />);

  // Synchronously, on the first render: no loading state.
  expect(screen.getByTestId('b')).toHaveTextContent('John Smith, Sarah Johnson');
  await act(async () => {});
  expect(mocked.getAllUsers).toHaveBeenCalledTimes(1);
});

test('stale data is shown at once and refreshed in the background', async () => {
  const first = render(<Probe id="a" />);
  await waitFor(() => expect(screen.getByTestId('a')).toHaveTextContent('John Smith'));
  first.unmount();

  now += STALE_TIME_MS + 1000;
  const next = deferred<typeof users>();
  mocked.getAllUsers.mockReturnValueOnce(next.promise);
  render(<Probe id="b" />);

  expect(screen.getByTestId('b')).toHaveTextContent('John Smith, Sarah Johnson');
  expect(mocked.getAllUsers).toHaveBeenCalledTimes(2);

  await act(async () => next.resolve([{ id: 1, name: 'John Smith' }, { id: 3, name: 'Mike Davis' }]));
  expect(screen.getByTestId('b')).toHaveTextContent('John Smith, Mike Davis');
});

test('invalidateUsers refetches once for all mounted components and updates them', async () => {
  render(
    <>
      <Probe id="a" />
      <Probe id="b" />
    </>
  );
  await waitFor(() => expect(screen.getByTestId('a')).toHaveTextContent('John Smith'));

  mocked.getAllUsers.mockResolvedValueOnce([{ id: 2, name: 'Sarah Johnson' }]);
  await act(async () => {
    await invalidateUsers();
  });

  expect(mocked.getAllUsers).toHaveBeenCalledTimes(2);
  expect(screen.getByTestId('a')).toHaveTextContent(/^Sarah Johnson$/);
  expect(screen.getByTestId('b')).toHaveTextContent(/^Sarah Johnson$/);
});

test('an older response that arrives late never overwrites a newer one', async () => {
  const older = deferred<typeof users>();
  const newer = deferred<typeof users>();
  mocked.getAllUsers.mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise);

  render(<Probe id="a" />);
  let invalidated!: Promise<void>;
  act(() => {
    invalidated = invalidateUsers();
  });
  expect(mocked.getAllUsers).toHaveBeenCalledTimes(2);

  await act(async () => {
    newer.resolve([{ id: 9, name: 'Newest Name' }]);
    await invalidated;
  });
  expect(screen.getByTestId('a')).toHaveTextContent(/^Newest Name$/);

  await act(async () => older.resolve([{ id: 1, name: 'Old Name' }]));
  expect(screen.getByTestId('a')).toHaveTextContent(/^Newest Name$/);
});

test('a failed refetch keeps the last data and reports the error until a refetch succeeds', async () => {
  function WithRetry() {
    const { refetch } = useUsersQuery();
    return <button onClick={() => refetch()}>Retry</button>;
  }
  render(
    <>
      <Probe id="a" />
      <WithRetry />
    </>
  );
  await waitFor(() => expect(screen.getByTestId('a')).toHaveTextContent('John Smith'));

  mocked.getAllUsers.mockRejectedValueOnce(new Error('Network Error'));
  await act(async () => {
    await invalidateUsers();
  });
  expect(screen.getByTestId('a')).toHaveTextContent('John Smith, Sarah Johnson [error]');

  userEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await waitFor(() => expect(screen.getByTestId('a')).toHaveTextContent(/^John Smith, Sarah Johnson$/));
  expect(mocked.getAllUsers).toHaveBeenCalledTimes(3);
});

test('the Users page and the Dashboard share the cache, and a delete invalidates it', async () => {
  mocked.deleteUser.mockResolvedValue();
  const dashboard = render(
    <MemoryRouter>
      <Dashboard />
    </MemoryRouter>
  );
  await screen.findByText('Total Users');
  dashboard.unmount();

  render(
    <MemoryRouter>
      <UserManagement />
    </MemoryRouter>
  );
  expect(await screen.findByText('Sarah Johnson')).toBeInTheDocument();
  expect(mocked.getAllUsers).toHaveBeenCalledTimes(1);

  mocked.getAllUsers.mockResolvedValueOnce([{ id: 1, name: 'John Smith' }]);
  const deleteButtons = screen.getAllByTestId('DeleteIcon');
  userEvent.click(deleteButtons[1]);

  await waitFor(() => expect(screen.queryByText('Sarah Johnson')).not.toBeInTheDocument());
  expect(mocked.deleteUser).toHaveBeenCalledWith(2);
  expect(mocked.getAllUsers).toHaveBeenCalledTimes(2);
});
