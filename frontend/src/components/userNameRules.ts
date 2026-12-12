import axios from 'axios';
import { User } from '../types/User';

export const NAME_MIN = 2;
export const NAME_MAX = 50;

// Letters in any language (with their accents), spaces, hyphens and apostrophes.
const NAME_PATTERN = /^[\p{L}\p{M}' -]+$/u;

/**
 * The client-side rules for a user's name, in one pure function. Returns the first problem's
 * message, or null when the name is fine. `editingId` lets a user keep their own name.
 */
export function validateUserName(raw: string, existing: User[], editingId?: number): string | null {
  const name = raw.trim();
  if (!name) return 'Name is required.';
  if (name.length < NAME_MIN || name.length > NAME_MAX) return `Name must be ${NAME_MIN} to ${NAME_MAX} characters.`;
  if (!NAME_PATTERN.test(name)) return 'Name can only contain letters, spaces, hyphens and apostrophes.';

  const key = name.toLocaleLowerCase();
  const taken = existing.some((u) => u.id !== editingId && (u.name ?? '').trim().toLocaleLowerCase() === key);
  if (taken) return 'A user with this name already exists.';

  return null;
}

/**
 * The server's message for the name field when the API answered 400 with
 * ValidationProblemDetails, or null for any other failure. Accepts "Name" or "name".
 */
export function serverNameError(err: unknown): string | null {
  if (!axios.isAxiosError(err) || err.response?.status !== 400) return null;
  const errors = (err.response.data as { errors?: Record<string, string[] | undefined> } | undefined)?.errors;
  if (!errors) return null;
  const field = Object.keys(errors).find((k) => k.toLowerCase() === 'name');
  return (field && errors[field]?.[0]) || null;
}
