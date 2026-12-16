import { CART_SESSION_HEADER } from '@abaya/shared';
import type { CorsOptions } from 'cors';
import { env } from './env';

export const corsOptions: CorsOptions = {
  origin: env.CORS_ORIGIN,
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id', CART_SESSION_HEADER],
  exposedHeaders: ['X-Request-Id'],
};
