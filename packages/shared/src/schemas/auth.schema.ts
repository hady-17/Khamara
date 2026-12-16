import { z } from 'zod';
import { AUTH } from '../constants/config';
import { emailSchema, lebanesePhoneSchema, textSchema } from './common.schema';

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

export const otpSendSchema = z.object({
  phone: lebanesePhoneSchema,
});

export const otpVerifySchema = z.object({
  phone: lebanesePhoneSchema,
  code: z.string().regex(new RegExp(`^\\d{${AUTH.otpLength}}$`), 'Invalid code'),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});
