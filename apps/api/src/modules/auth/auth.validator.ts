import {
  forgotPasswordSchema,
  loginSchema,
  refreshSchema,
  registerSchema,
  resetPasswordSchema,
} from '@abaya/shared';

export const registerSchemas = { body: registerSchema };
export const loginSchemas = { body: loginSchema };
export const refreshSchemas = { body: refreshSchema };
export const forgotPasswordSchemas = { body: forgotPasswordSchema };
export const resetPasswordSchemas = { body: resetPasswordSchema };
