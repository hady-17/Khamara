import type {
  AuthSession,
  RegisterResult,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '@abaya/shared';
import { AuthSessionMissingError, type Session } from '@supabase/supabase-js';
import type { z } from 'zod';
import { env } from '../../config/env';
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

/**
 * Sends the reset email. Supabase answers the same way for an email that has no
 * account, so this doesn't reveal who has one.
 */
export async function forgotPassword({
  email,
  locale = 'ar',
}: z.infer<typeof forgotPasswordSchema>): Promise<void> {
  const redirectTo = `${env.NEXT_PUBLIC_APP_URL}/${locale}/auth/reset-password`;
  const { error } = await createSupabase().auth.resetPasswordForEmail(email, { redirectTo });
  if (error) throw toHttpError(error);
}

/**
 * Sets a new password with the code from the reset email, ends every session the
 * account had (whoever else was signed in), and signs the customer in again.
 */
export async function resetPassword({
  tokenHash,
  password,
}: z.infer<typeof resetPasswordSchema>): Promise<AuthSession> {
  const supabase = createSupabase();
  const { data, error } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: 'recovery',
  });
  if (error || !data.user?.email || !data.session) {
    if (error?.status === 429) throw toHttpError(error);
    // Used, expired or made up: the customer can only ask for a new link.
    throw new HttpError(400, 'INVALID_RESET_LINK', 'This reset link is invalid or has expired');
  }

  const updated = await supabase.auth.admin.updateUserById(data.user.id, { password });
  if (updated.error) throw toHttpError(updated.error);
  await supabase.auth.admin.signOut(data.session.access_token, 'global');
  return login({ email: data.user.email, password });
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
