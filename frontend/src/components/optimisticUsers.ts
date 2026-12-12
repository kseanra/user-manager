import { User } from '../types/User';

/**
 * Pure helpers for the optimistic updates on the Users page. Each one takes the latest list
 * (from a functional state update) and changes only the user it is about, so a rollback never
 * undoes another change that happened while its request was in flight.
 */

/** Remembers each user's position in the list the server last returned. */
export function positionsOf(users: User[]): Map<number, number> {
  return new Map(users.map((u, i) => [u.id, i]));
}

export function withoutUser(users: User[], id: number): User[] {
  return users.filter((u) => u.id !== id);
}

/**
 * Puts a user back where the server's list had it. Rows deleted meanwhile stay deleted, and a
 * user that is already back (for example after a reload) is not added twice.
 */
export function withRestoredUser(users: User[], user: User, positions: Map<number, number>): User[] {
  if (users.some((u) => u.id === user.id)) return users;
  const at = (u: User) => positions.get(u.id) ?? Number.MAX_SAFE_INTEGER;
  const index = users.findIndex((u) => at(u) > at(user));
  return index === -1 ? [...users, user] : [...users.slice(0, index), user, ...users.slice(index)];
}

/** Changes one user's name. With `onlyIf`, only when the name is still that value. */
export function withName(users: User[], id: number, name: string, onlyIf?: string): User[] {
  return users.map((u) => (u.id === id && (onlyIf === undefined || u.name === onlyIf) ? { ...u, name } : u));
}
