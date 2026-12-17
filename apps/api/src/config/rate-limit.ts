import { rateLimit, type Options } from 'express-rate-limit';
import { HttpError } from '../lib/http-error';

const common = {
  windowMs: 15 * 60 * 1000,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  // Through the error handler, so the response has the same shape as every other error.
  handler: (_req, _res, next) =>
    next(new HttpError(429, 'TOO_MANY_REQUESTS', 'Too many attempts, try again later')),
} satisfies Partial<Options>;

/** Default limit for all /api routes. */
export const apiLimiter = rateLimit({ ...common, limit: 300 });

/** Stricter limit for register and OTP endpoints. */
export const authLimiter = rateLimit({ ...common, limit: 10 });

/** Enough for real customers behind a shared IP, few enough to stop a flood of fake orders. */
export const checkoutLimiter = rateLimit({ ...common, limit: 20 });

/** Counts failed logins only: mobile customers often share one IP address. */
export const loginLimiter = rateLimit({ ...common, limit: 10, skipSuccessfulRequests: true });
