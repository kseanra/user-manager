import { useEffect, useSyncExternalStore } from 'react';
import { User } from '../types/User';
import { userService } from '../services/userService';

// Task R-05: a shared, cached users query. One store outside React; components subscribe to it.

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

interface Snapshot {
  data: User[] | undefined;
  error: unknown;
  isFetching: boolean;
  /** Date.now() of the last successful fetch, 0 when there is none. */
  updatedAt: number;
  /** Set by invalidateUsers(): the data must be fetched again whatever its age. */
  invalidated: boolean;
}

const initial: Snapshot = { data: undefined, error: undefined, isFetching: false, updatedAt: 0, invalidated: false };

let snapshot: Snapshot = initial;
const listeners = new Set<() => void>();
/** Increases for every request started. Only the request holding the latest number may write. */
let latestRequest = 0;
let inFlight: Promise<void> | null = null;

function update(patch: Partial<Snapshot>) {
  // A new object on every change, so useSyncExternalStore sees the change by reference.
  snapshot = { ...snapshot, ...patch };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getSnapshot = () => snapshot;

function isFresh() {
  return snapshot.data !== undefined && !snapshot.invalidated && Date.now() - snapshot.updatedAt < STALE_TIME_MS;
}

/** Always starts a new request. Responses from older requests are dropped. */
function startFetch(): Promise<void> {
  const requestId = ++latestRequest;
  update({ isFetching: true });

  // Promise.resolve: the call itself stays synchronous, and a non-promise result can't break us.
  const request = Promise.resolve(userService.getAllUsers()).then(
    (data) => {
      if (requestId !== latestRequest) return; // a newer request owns the cache now
      update({ data, error: undefined, isFetching: false, updatedAt: Date.now(), invalidated: false });
    },
    (error: unknown) => {
      if (requestId !== latestRequest) return;
      update({ error, isFetching: false }); // keep the last good data
    }
  );

  inFlight = request;
  request.finally(() => {
    if (inFlight === request) inFlight = null;
  });
  return request;
}

/** Fetch only when needed: share a running request, skip fresh data. */
function ensureFresh(): Promise<void> {
  if (inFlight) return inFlight;
  if (isFresh()) return Promise.resolve();
  return startFetch();
}

const refetch = () => startFetch();

/** Read the shared users list. Every component that calls it shares one cache and one request. */
export function useUsersQuery(): UsersQueryResult {
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    void ensureFresh();
  }, []);

  return {
    data: state.data,
    error: state.error,
    isLoading: state.data === undefined && (state.isFetching || state.error === undefined),
    isFetching: state.isFetching,
    refetch,
  };
}

/**
 * Mark the cached users as stale. If any component is using the query, fetch again now;
 * otherwise the next component that mounts fetches. Resolves when that request settles.
 */
export function invalidateUsers(): Promise<void> {
  update({ invalidated: true });
  return listeners.size > 0 ? startFetch() : Promise.resolve();
}

/** Forget everything: cached data, errors and requests in flight. Used by the tests. */
export function resetUsersCache(): void {
  latestRequest++; // any response still on its way is now ignored
  inFlight = null;
  update(initial);
}
