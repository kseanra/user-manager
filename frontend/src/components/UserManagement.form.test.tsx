import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import UserManagement from './UserManagement';
import { userService } from '../services/userService';

// Task R-04: an accessible Add/Edit user form with validation and server errors.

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

/** What axios rejects with when the API answers 400 with ValidationProblemDetails. */
function validationError(errors: Record<string, string[]>) {
  return Object.assign(new Error('Request failed with status code 400'), {
    isAxiosError: true,
    response: {
      status: 400,
      data: { title: 'One or more validation errors occurred.', status: 400, errors },
    },
  });
}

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
  mocked.getAllUsers.mockResolvedValue(users);
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

async function openAddDialog() {
  render(
    <MemoryRouter>
      <UserManagement />
    </MemoryRouter>
  );
  await screen.findByText('John Smith');
  userEvent.click(screen.getByRole('button', { name: /add user/i }));
  return screen.findByRole('dialog', { name: 'Add user' });
}

const nameInput = () => screen.getByRole('textbox', { name: /^name/i });
const submitButton = () => screen.getByRole('button', { name: /submit|saving/i });

test('submitting an empty form shows an accessible error, focuses the field and calls nothing', async () => {
  await openAddDialog();

  userEvent.click(submitButton());

  expect(await screen.findByText('Name is required.')).toBeInTheDocument();
  expect(nameInput()).toHaveAttribute('aria-invalid', 'true');
  expect(nameInput()).toHaveAccessibleDescription('Name is required.');
  expect(nameInput()).toHaveFocus();
  expect(mocked.createUser).not.toHaveBeenCalled();
});

test('errors wait until the field is left, then follow the typing', async () => {
  await openAddDialog();

  userEvent.type(nameInput(), 'A');
  expect(screen.queryByText(/2 to 50 characters/i)).not.toBeInTheDocument();

  userEvent.tab();
  expect(await screen.findByText('Name must be 2 to 50 characters.')).toBeInTheDocument();

  userEvent.type(nameInput(), 'da');
  await waitFor(() => expect(screen.queryByText(/2 to 50 characters/i)).not.toBeInTheDocument());
  expect(nameInput()).not.toHaveAttribute('aria-invalid', 'true');
});

test('a name that already exists is rejected, ignoring case and outer spaces', async () => {
  await openAddDialog();

  userEvent.type(nameInput(), '  john SMITH ');
  userEvent.click(submitButton());

  expect(await screen.findByText('A user with this name already exists.')).toBeInTheDocument();
  expect(mocked.createUser).not.toHaveBeenCalled();
});

test('a 400 from the API shows its Name message under the field and keeps the dialog open', async () => {
  mocked.createUser.mockRejectedValue(validationError({ Name: ['That name is reserved.'] }));
  await openAddDialog();

  userEvent.type(nameInput(), 'Admin User');
  userEvent.click(submitButton());

  expect(await screen.findByText('That name is reserved.')).toBeInTheDocument();
  expect(nameInput()).toHaveAccessibleDescription('That name is reserved.');
  expect(nameInput()).toHaveValue('Admin User');
  expect(screen.getByRole('dialog', { name: 'Add user' })).toBeInTheDocument();
});

test('any other failure shows an alert inside the dialog and keeps what was typed', async () => {
  mocked.createUser.mockRejectedValue(new Error('Network Error'));
  const dialog = await openAddDialog();

  userEvent.type(nameInput(), 'Grace Hopper');
  userEvent.click(submitButton());

  const alert = await screen.findByText("Couldn't save the user. Try again.");
  expect(dialog).toContainElement(alert);
  expect(alert.closest('[role="alert"]')).not.toBeNull();
  expect(nameInput()).toHaveValue('Grace Hopper');
});

test('while saving, the button is disabled, says Saving… and a second submit sends nothing', async () => {
  const call = deferred<{ id: number; name: string }>();
  mocked.createUser.mockReturnValue(call.promise);
  await openAddDialog();

  userEvent.type(nameInput(), 'Grace Hopper');
  userEvent.click(submitButton());

  await waitFor(() => expect(submitButton()).toBeDisabled());
  expect(submitButton()).toHaveTextContent('Saving…');
  // A user can't click a disabled MUI button, so try harder: a raw click and an Enter-style submit.
  fireEvent.click(submitButton());
  fireEvent.submit(nameInput().closest('form') ?? nameInput());
  expect(mocked.createUser).toHaveBeenCalledTimes(1);
  expect(mocked.createUser).toHaveBeenCalledWith({ name: 'Grace Hopper' });

  await act(async () => call.resolve({ id: 3, name: 'Grace Hopper' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});
