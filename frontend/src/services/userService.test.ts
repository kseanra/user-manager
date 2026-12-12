import { userService } from './userService';

// userService creates its axios instance when it loads: hand it a fake one.
jest.mock('axios', () => {
  const mockApi = { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() };
  return { __esModule: true, default: { create: () => mockApi }, mockApi };
});
const { mockApi } = jest.requireMock('axios');

test('getUserById calls GET /users/{id} and returns the user', async () => {
  mockApi.get.mockResolvedValue({ data: { id: 3, name: 'Mike Davis' } });

  await expect(userService.getUserById(3)).resolves.toEqual({ id: 3, name: 'Mike Davis' });
  expect(mockApi.get).toHaveBeenCalledWith('/users/3');
}, 2000);
