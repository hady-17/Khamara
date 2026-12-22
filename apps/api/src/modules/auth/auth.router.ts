import { Router } from 'express';
import { authLimiter, loginLimiter } from '../../config/rate-limit';
import { validate } from '../../middleware/validate';
import * as controller from './auth.controller';
import {
  forgotPasswordSchemas,
  loginSchemas,
  refreshSchemas,
  registerSchemas,
  resetPasswordSchemas,
} from './auth.validator';

export const authRouter = Router();

// Responses carry tokens: never let a browser or proxy store them.
authRouter.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

authRouter.post('/register', authLimiter, validate(registerSchemas), controller.register);
authRouter.post('/login', loginLimiter, validate(loginSchemas), controller.login);
authRouter.post(
  '/forgot-password',
  authLimiter,
  validate(forgotPasswordSchemas),
  controller.forgotPassword,
);
authRouter.post(
  '/reset-password',
  authLimiter,
  validate(resetPasswordSchemas),
  controller.resetPassword,
);
authRouter.post('/refresh', validate(refreshSchemas), controller.refresh);
authRouter.post('/logout', controller.logout);
