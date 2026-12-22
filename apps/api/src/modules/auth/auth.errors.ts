import { isAuthError } from '@supabase/supabase-js';
import { HttpError } from '../../lib/http-error';

/** Turns a Supabase Auth error into one of ours. Unrecognised ones are returned as they are (500). */
export function toHttpError(err: unknown): unknown {
  if (!isAuthError(err)) return err;
  switch (err.code) {
    case 'invalid_credentials':
      return new HttpError(401, 'INVALID_CREDENTIALS', 'Wrong email or password');
    case 'email_not_confirmed':
      return new HttpError(403, 'EMAIL_NOT_CONFIRMED', 'Confirm your email before signing in');
    case 'user_banned':
      return new HttpError(403, 'ACCOUNT_DISABLED', 'This account is disabled');
    case 'weak_password':
      return new HttpError(400, 'WEAK_PASSWORD', err.message);
    case 'otp_expired':
      return new HttpError(400, 'INVALID_RESET_LINK', 'This reset link is invalid or has expired');
    case 'same_password':
      return new HttpError(400, 'SAME_PASSWORD', 'Choose a password you have not used before');
    case 'email_address_invalid':
    case 'validation_failed':
      return HttpError.badRequest(err.message);
    case 'email_exists':
    case 'user_already_exists':
      return new HttpError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
    case 'signup_disabled':
    case 'email_provider_disabled':
      return new HttpError(403, 'SIGNUP_DISABLED', 'Sign-up is currently closed');
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return new HttpError(429, 'TOO_MANY_REQUESTS', 'Too many attempts, try again later');
    case 'refresh_token_not_found':
    case 'refresh_token_already_used':
    case 'session_not_found':
    case 'session_expired':
    case 'user_not_found':
      return HttpError.unauthorized('Session expired, sign in again');
    default:
      return err;
  }
}
