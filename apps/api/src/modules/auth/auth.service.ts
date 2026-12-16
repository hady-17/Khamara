import type { AuthSession, RegisterResult, loginSchema, registerSchema } from '@abaya/shared';
import { AuthSessionMissingError, type Session } from '@supabase/supabase-js';
import type { z } from 'zod';
import { HttpError } from '../../lib/http-error';
import { createSupabase } from '../../lib/supabase';
import { loadUser } from '../user/user.service';
import { toHttpError } from './auth.errors';

/**
 * Creates the Supabase user. With email confirmation on, Supabase answers the
 * same way for an email that's already registered, so this doesn't reveal who
 * has an account.
 */
export async function register({
  email,
  password,
  fullName,
}: z.infer<typeof registerSchema>): Promise<RegisterResult> {
  const { data, error } = await createSupabase().auth.signUp({
    email,
    password,
    options: { data: { fullName } },
  });
  if (error) throw toHttpError(error);
  return { session: data.session && (await toAuthSession(data.session)) };
}

export async function login(credentials: z.infer<typeof loginSchema>): Promise<AuthSession> {
  const { data, error } = await createSupabase().auth.signInWithPassword(credentials);
  if (error) throw toHttpError(error);
  return toAuthSession(data.session);
}

export async function refresh(refreshToken: string): Promise<AuthSession> {
  const { data, error } = await createSupabase().auth.refreshSession({
    refresh_token: refreshToken,
  });
  // A malformed token is reported as validation_failed. For the caller it's the same: sign in again.
  if (error && error.code !== 'validation_failed') throw toHttpError(error);
  if (!data.session) throw HttpError.unauthorized('Session expired, sign in again');
  return toAuthSession(data.session);
}

/** Ends this session only; other devices stay signed in. Already signed out counts as success. */
export async function logout(accessToken: string): Promise<void> {
  const { error } = await createSupabase().auth.admin.signOut(accessToken, 'local');
  if (!error || error instanceof AuthSessionMissingError) return;
  const mapped = toHttpError(error);
  if (!(mapped instanceof HttpError && mapped.status === 401)) throw mapped;
}

async function toAuthSession(session: Session): Promise<AuthSession> {
  const { user } = session;
  return {
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    expiresAt: new Date(Date.now() + session.expires_in * 1000).toISOString(),
    user: await loadUser({
      userId: user.id,
      email: user.email || null,
      metadata: user.user_metadata,
    }),
  };
}
