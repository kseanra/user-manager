import { User } from '../types/User';

// Task R-05: a shared, cached users query. See TASK.md.

/** How long fetched users count as fresh. Within this time, a new subscriber gets no request. */
export const STALE_TIME_MS = 30_000;

export interface UsersQueryResult {
  /** The last users that loaded successfully, or undefined before the first success. */
  data: User[] | undefined;
  /** The error from the last request, or undefined. Cleared by the next success. */
  error: unknown;
  /** True while the first load runs and there is no data yet. */
  isLoading: boolean;
  /** True whenever a request is running, including background refetches. */
  isFetching: boolean;
  /** Fetch again now, even when the data is fresh. Resolves when the request settles. */
  refetch: () => Promise<void>;
}

/** Read the shared users list. Every component that calls it shares one cache and one request. */
export function useUsersQuery(): UsersQueryResult {
  // TODO(task R-05): replace this stub.
  throw new Error('useUsersQuery is not implemented yet (task R-05)');
}

/**
 * Mark the cached users as stale. If any component is using the query, fetch again now;
 * otherwise the next component that mounts fetches. Resolves when that request settles.
 */
export function invalidateUsers(): Promise<void> {
  // TODO(task R-05)
  return Promise.resolve();
}

/** Forget everything: cached data, errors and requests in flight. Used by the tests. */
export function resetUsersCache(): void {
  // TODO(task R-05)
}
