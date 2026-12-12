import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import UserManagement from './UserManagement';
import { userService } from '../services/userService';

// Task R-04: extra edge-case tests used when reviewing.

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


async function openEditDialog(name: string) {
  render(
    <MemoryRouter>
      <UserManagement />
    </MemoryRouter>
  );
  await screen.findByText(name);
  const row = screen.getByText(name).closest('tr')!;
  userEvent.click(row.querySelectorAll('button')[0]);
  return screen.findByRole('dialog', { name: 'Edit user' });
}

test('Enter in the field submits the trimmed name', async () => {
  mocked.createUser.mockResolvedValue({ id: 3, name: 'Grace Hopper' });
  await openAddDialog();

  userEvent.type(nameInput(), '  Grace Hopper  {enter}');

  await waitFor(() => expect(mocked.createUser).toHaveBeenCalledWith({ name: 'Grace Hopper' }));
});

test('digits and symbols are rejected; accents, hyphens and apostrophes are fine', async () => {
  await openAddDialog();

  userEvent.type(nameInput(), 'R2-D2');
  userEvent.tab();
  expect(await screen.findByText('Name can only contain letters, spaces, hyphens and apostrophes.')).toBeInTheDocument();

  userEvent.clear(nameInput());
  userEvent.type(nameInput(), "Zoë O'Brien-Núñez");
  await waitFor(() => expect(nameInput()).not.toHaveAttribute('aria-invalid', 'true'));
});

test('50 characters are allowed and 51 are not', async () => {
  await openAddDialog();

  userEvent.type(nameInput(), 'a'.repeat(50));
  userEvent.tab();
  expect(nameInput()).not.toHaveAttribute('aria-invalid', 'true');

  userEvent.type(nameInput(), 'a');
  expect(await screen.findByText('Name must be 2 to 50 characters.')).toBeInTheDocument();
});

test('editing keeps the user’s own name allowed and sends the id', async () => {
  mocked.updateUser.mockResolvedValue({ id: 1, name: 'John Smith' });
  await openEditDialog('John Smith');

  expect(nameInput()).toHaveValue('John Smith');
  userEvent.click(submitButton());

  await waitFor(() => expect(mocked.updateUser).toHaveBeenCalledWith({ id: 1, name: 'John Smith' }));
});

test('editing to another user’s name is rejected', async () => {
  await openEditDialog('John Smith');

  userEvent.clear(nameInput());
  userEvent.type(nameInput(), 'sarah johnson');
  userEvent.click(submitButton());

  expect(await screen.findByText('A user with this name already exists.')).toBeInTheDocument();
  expect(mocked.updateUser).not.toHaveBeenCalled();
});

test('cancel and reopen starts from a clean form', async () => {
  await openAddDialog();
  userEvent.type(nameInput(), 'x');
  userEvent.click(submitButton());
  expect(await screen.findByText('Name must be 2 to 50 characters.')).toBeInTheDocument();

  userEvent.click(screen.getByRole('button', { name: /cancel/i }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  userEvent.click(screen.getByRole('button', { name: /add user/i }));
  await screen.findByRole('dialog', { name: 'Add user' });

  expect(nameInput()).toHaveValue('');
  expect(screen.queryByText(/2 to 50 characters/i)).not.toBeInTheDocument();
});

test('a lower-case "name" key from the server works too, and typing clears it', async () => {
  mocked.createUser.mockRejectedValue(validationError({ name: ['Taken on the server.'] }));
  await openAddDialog();

  userEvent.type(nameInput(), 'Grace Hopper');
  userEvent.click(submitButton());
  expect(await screen.findByText('Taken on the server.')).toBeInTheDocument();

  userEvent.type(nameInput(), 's');
  await waitFor(() => expect(screen.queryByText('Taken on the server.')).not.toBeInTheDocument());
});

test('a 400 without a name error falls back to the general alert', async () => {
  mocked.createUser.mockRejectedValue(validationError({ Email: ['Not used here.'] }));
  await openAddDialog();

  userEvent.type(nameInput(), 'Grace Hopper');
  userEvent.click(submitButton());

  expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't save the user. Try again.");
});
