import { userService } from './userService';

// userService creates its axios instance when it loads: hand it a fake one.
jest.mock('axios', () => {
  const mockApi = { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() };
  return { __esModule: true, default: { create: () => mockApi }, mockApi };
});
const { mockApi } = jest.requireMock('axios');

test('deleteUser calls DELETE /users/{id}', async () => {
  mockApi.delete.mockResolvedValue({ status: 204 });

  await userService.deleteUser(5);

  expect(mockApi.delete).toHaveBeenCalledWith('/users/5');
});
