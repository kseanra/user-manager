import { serverNameError, validateUserName } from './userNameRules';

// Task R-04: the rules are a pure function, so they can be tested without rendering.
const users = [
  { id: 1, name: 'John Smith' },
  { id: 2, name: 'Sarah Johnson' },
];

test.each([
  ['', 'Name is required.'],
  ['   ', 'Name is required.'],
  ['A', 'Name must be 2 to 50 characters.'],
  [' A ', 'Name must be 2 to 50 characters.'],
  ['a'.repeat(51), 'Name must be 2 to 50 characters.'],
  ['Bob99', 'Name can only contain letters, spaces, hyphens and apostrophes.'],
  ['JOHN smith', 'A user with this name already exists.'],
])('validateUserName(%j) is %j', (input, message) => {
  expect(validateUserName(input, users)).toBe(message);
});

test.each(['Al', 'Zoë Ng', "D'Arcy", 'Jean-Luc', '李小龍'])('validateUserName(%j) is fine', (input) => {
  expect(validateUserName(input, users)).toBeNull();
});

test('a user may keep their own name', () => {
  expect(validateUserName('John Smith', users, 1)).toBeNull();
  expect(validateUserName('John Smith', users, 2)).toBe('A user with this name already exists.');
});

test('serverNameError only reads 400 responses with a name error', () => {
  const axiosLike = (status: number, data: unknown) => ({ isAxiosError: true, response: { status, data } });
  expect(serverNameError(axiosLike(400, { errors: { Name: ['Too rude.'] } }))).toBe('Too rude.');
  expect(serverNameError(axiosLike(400, { errors: { name: ['Too rude.'] } }))).toBe('Too rude.');
  expect(serverNameError(axiosLike(400, { errors: { Other: ['x'] } }))).toBeNull();
  expect(serverNameError(axiosLike(500, { errors: { Name: ['x'] } }))).toBeNull();
  expect(serverNameError(new Error('Network Error'))).toBeNull();
});
