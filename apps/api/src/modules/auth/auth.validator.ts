import { loginSchema, refreshSchema, registerSchema } from '@abaya/shared';

export const registerSchemas = { body: registerSchema };
export const loginSchemas = { body: loginSchema };
export const refreshSchemas = { body: refreshSchema };
