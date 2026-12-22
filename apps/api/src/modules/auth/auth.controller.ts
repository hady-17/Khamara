import type {
  ApiSuccess,
  AuthSession,
  RegisterResult,
  forgotPasswordSchema,
  loginSchema,
  refreshSchema,
  registerSchema,
  resetPasswordSchema,
} from '@abaya/shared';
import type { RequestHandler } from 'express';
import { verifyAccessToken } from '../../lib/access-token';
import { bearerToken } from '../../middleware/auth';
import { validated } from '../../middleware/validate';
import * as authService from './auth.service';

export const register: RequestHandler = async (req, res) => {
  const data = await authService.register(validated<typeof registerSchema>(req, 'body'));
  res.status(201).json({ data } satisfies ApiSuccess<RegisterResult>);
};

export const login: RequestHandler = async (req, res) => {
  const data = await authService.login(validated<typeof loginSchema>(req, 'body'));
  res.json({ data } satisfies ApiSuccess<AuthSession>);
};

export const refresh: RequestHandler = async (req, res) => {
  const { refreshToken } = validated<typeof refreshSchema>(req, 'body');
  const data = await authService.refresh(refreshToken);
  res.json({ data } satisfies ApiSuccess<AuthSession>);
};

export const logout: RequestHandler = async (req, res) => {
  const token = bearerToken(req);
  await verifyAccessToken(token);
  await authService.logout(token);
  res.status(204).end();
};

export const forgotPassword: RequestHandler = async (req, res) => {
  await authService.forgotPassword(validated<typeof forgotPasswordSchema>(req, 'body'));
  res.status(204).end();
};

export const resetPassword: RequestHandler = async (req, res) => {
  const data = await authService.resetPassword(validated<typeof resetPasswordSchema>(req, 'body'));
  res.json({ data } satisfies ApiSuccess<AuthSession>);
};
