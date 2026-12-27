import type { RequestHandler } from 'express';
import { vi } from 'vitest';

// Rate limits are per address and the tests all come from one: they are tested on their own.
vi.mock('../src/config/rate-limit', () => {
  const pass: RequestHandler = (_req, _res, next) => next();
  return { apiLimiter: pass, authLimiter: pass, loginLimiter: pass, checkoutLimiter: pass };
});

// The suite empties tables, so it must never be pointed at a real project.
const url = process.env.TEST_DATABASE_URL;
if (url) {
  const database = new URL(url).pathname.slice(1);
  if (
    /supabase|pooler|amazonaws|neon\.tech|railway|render\.com/i.test(url) ||
    !/test/i.test(database)
  ) {
    throw new Error(
      `TEST_DATABASE_URL must be a throwaway database with "test" in its name (got "${database}"). Refusing to run.`,
    );
  }
}
