import { userService } from './userService';

// userService creates its axios instance when it loads: hand it a fake one.
jest.mock('axios', () => {
  const mockApi = { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() };
  return { __esModule: true, default: { create: () => mockApi }, mockApi };
});
const { mockApi } = jest.requireMock('axios');

test('updateUser calls PUT /users/{id} with the name and returns the user', async () => {
  mockApi.put.mockResolvedValue({ data: { id: 2, name: 'Sarah Connor' } });

  const user = await userService.updateUser({ id: 2, name: 'Sarah Connor' });

  expect(mockApi.put).toHaveBeenCalledWith('/users/2', expect.objectContaining({ name: 'Sarah Connor' }));
  expect(user).toEqual({ id: 2, name: 'Sarah Connor' });
});
