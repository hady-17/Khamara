import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpError } from '../../lib/http-error';
import { createSupabase } from '../../lib/supabase';
import { loadUser } from '../user/user.service';
import { forgotPassword, resetPassword } from './auth.service';

vi.mock('../../lib/supabase');
vi.mock('../user/user.service');

const auth = {
  resetPasswordForEmail: vi.fn(),
  verifyOtp: vi.fn(),
  signInWithPassword: vi.fn(),
  admin: { updateUserById: vi.fn(), signOut: vi.fn() },
};
const recovered = {
  data: {
    user: { id: 'u1', email: 'a@example.com', user_metadata: {} },
    session: { access_token: 'recovery-token' },
  },
  error: null,
};
const signedIn = {
  data: {
    session: {
      access_token: 'at',
      refresh_token: 'rt',
      expires_in: 3600,
      user: { id: 'u1', email: 'a@example.com', user_metadata: {} },
    },
  },
  error: null,
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(createSupabase).mockReturnValue({ auth } as never);
  vi.mocked(loadUser).mockResolvedValue({ id: 'u1' } as never);
});

describe('forgotPassword', () => {
  it('links back to the reset page in the customer’s language', async () => {
    auth.resetPasswordForEmail.mockResolvedValue({ error: null });
    await forgotPassword({ email: 'a@example.com', locale: 'en' });
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith('a@example.com', {
      redirectTo: 'http://localhost:3000/en/auth/reset-password',
    });
  });

  it('defaults to Arabic', async () => {
    auth.resetPasswordForEmail.mockResolvedValue({ error: null });
    await forgotPassword({ email: 'a@example.com' });
    expect(auth.resetPasswordForEmail.mock.calls[0]?.[1]).toEqual({
      redirectTo: 'http://localhost:3000/ar/auth/reset-password',
    });
  });
});

describe('resetPassword', () => {
  const input = { tokenHash: 'hash', password: 'a-new-password' };

  it('sets the password, ends every session, then signs in again', async () => {
    auth.verifyOtp.mockResolvedValue(recovered);
    auth.admin.updateUserById.mockResolvedValue({ error: null });
    auth.admin.signOut.mockResolvedValue({ error: null });
    auth.signInWithPassword.mockResolvedValue(signedIn);

    const session = await resetPassword(input);

    expect(auth.verifyOtp).toHaveBeenCalledWith({ token_hash: 'hash', type: 'recovery' });
    expect(auth.admin.updateUserById).toHaveBeenCalledWith('u1', { password: 'a-new-password' });
    expect(auth.admin.signOut).toHaveBeenCalledWith('recovery-token', 'global');
    expect(auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'a@example.com',
      password: 'a-new-password',
    });
    expect(auth.admin.signOut.mock.invocationCallOrder[0]).toBeLessThan(
      auth.signInWithPassword.mock.invocationCallOrder[0] ?? 0,
    );
    expect(session.accessToken).toBe('at');
  });

  it('refuses a link that is used up or expired, and changes nothing', async () => {
    auth.verifyOtp.mockResolvedValue({
      data: { user: null, session: null },
      error: { status: 403, code: 'otp_expired', message: 'Token has expired or is invalid' },
    });
    await expect(resetPassword(input)).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_RESET_LINK',
    });
    expect(auth.admin.updateUserById).not.toHaveBeenCalled();
  });

  it('turns a weak password into a 400 and keeps the old sessions', async () => {
    auth.verifyOtp.mockResolvedValue(recovered);
    const { AuthApiError } = await import('@supabase/supabase-js');
    auth.admin.updateUserById.mockResolvedValue({
      error: new AuthApiError('Password is too weak', 422, 'weak_password'),
    });
    const err: unknown = await resetPassword(input).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(HttpError);
    expect(err).toMatchObject({ status: 400, code: 'WEAK_PASSWORD' });
    expect(auth.admin.signOut).not.toHaveBeenCalled();
  });
});
