import { z } from 'zod';
import { AUTH } from '../constants/config';
import {
  emailSchema,
  lebanesePhoneSchema,
  localeSchema,
  textSchema,
  timestampSchema,
} from './common.schema';
import { profileSchema } from './user.schema';

const passwordSchema = z.string().min(AUTH.passwordMinLength).max(AUTH.passwordMaxLength);

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  fullName: textSchema(120),
});

export const loginSchema = z.object({
  email: emailSchema,
  // Don't enforce min length on login: just check it's present.
  password: z.string().min(1).max(AUTH.passwordMaxLength),
});

/** POST /api/auth/forgot-password. The link in the email opens the store in this language. */
export const forgotPasswordSchema = z.object({
  email: emailSchema,
  locale: localeSchema.optional(),
});

/** POST /api/auth/reset-password. tokenHash comes from the link in the reset email. */
export const resetPasswordSchema = z.object({
  tokenHash: z.string().min(1).max(512),
  password: passwordSchema,
});

export const otpSendSchema = z.object({
  phone: lebanesePhoneSchema,
});

export const otpVerifySchema = z.object({
  phone: lebanesePhoneSchema,
  code: z.string().regex(new RegExp(`^\\d{${AUTH.otpLength}}$`), 'Invalid code'),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1).max(4096),
});

/** Returned by login and refresh. Send accessToken as `Authorization: Bearer <token>`. */
export const authSessionSchema = z.object({
  accessToken: z.string(),
  /** Single use: each refresh returns a new one. */
  refreshToken: z.string(),
  expiresAt: timestampSchema,
  user: profileSchema,
});

/** POST /api/auth/register. session is null until the customer confirms their email. */
export const registerResultSchema = z.object({ session: authSessionSchema.nullable() });
