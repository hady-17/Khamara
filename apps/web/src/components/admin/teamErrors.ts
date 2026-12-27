import { ApiRequestError } from '@/lib/api';

/** What the API refuses on roles and admin accounts, each with its own words. */
export const TEAM_ERRORS = [
  'NAME_TAKEN',
  'ROLE_LOCKED',
  'ROLE_IN_USE',
  'CANNOT_GRANT',
  'SELF_CHANGE',
  'LAST_OWNER',
  'ALREADY_STAFF',
  'USER_NOT_FOUND',
] as const;
export type TeamError = (typeof TEAM_ERRORS)[number];

export const teamError = (error: unknown): TeamError | null =>
  error instanceof ApiRequestError && (TEAM_ERRORS as readonly string[]).includes(error.code)
    ? (error.code as TeamError)
    : null;
