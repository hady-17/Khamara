import { LOG_LEVELS } from '@abaya/logger';
import { z } from 'zod';

/**
 * Environment validation. The process refuses to start on invalid config.
 *
 * Third-party secrets are optional for now (frontend-first build: the API boots
 * without Redis/Twilio/Sentry). Make each one required when its module lands.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z
    .string()
    .default('http://localhost:3000')
    .transform((v) => v.split(',').map((o) => o.trim())),
  /** The storefront's address: password reset emails link back to it. */
  NEXT_PUBLIC_APP_URL: z
    .url()
    .default('http://localhost:3000')
    .transform((v) => v.replace(/\/+$/, '')),
  LOG_LEVEL: z.enum(LOG_LEVELS).default('info'),
  /**
   * Which proxies' X-Forwarded-For to believe, so rate limits count real clients: the number
   * of proxies in front of the API (0 when nothing is), or a comma-separated list of their
   * addresses (IPs, CIDR ranges, loopback, linklocal, uniquelocal). Never "true": that
   * would let anyone pick their own IP.
   */
  TRUST_PROXY: z
    .string()
    .trim()
    .default('1')
    .refine(
      (v) =>
        /^\d{1,2}$/.test(v) ||
        v
          .split(',')
          .every((p) =>
            /^(loopback|linklocal|uniquelocal|[\da-f.:]+(\/\d{1,3})?)$/i.test(p.trim()),
          ),
      'Use the number of proxies, or a comma-separated list of their addresses',
    )
    .transform((v) => (/^\d+$/.test(v) ? Number(v) : v)),

  DATABASE_URL: z.url(),
  SUPABASE_URL: z.url(),
  SUPABASE_SECRET_KEY: z.string().min(1),
  REDIS_URL: z.url().optional(),
  TWILIO_ACCOUNT_SID: z.string().optional(),
  TWILIO_AUTH_TOKEN: z.string().optional(),
  TWILIO_PHONE_NUMBER: z.string().optional(),
  SENTRY_DSN: z.url().optional(),
});

// Treat `KEY=` (empty) as unset, so .env.example can be copied as-is with blanks.
const definedEnv = Object.fromEntries(
  Object.entries(process.env).filter(([, value]) => value !== undefined && value.trim() !== ''),
);

const parsed = envSchema.safeParse(definedEnv);

// Logger isn't available yet (it needs a valid env), so use console here.
if (!parsed.success) {
  console.error('Invalid environment variables:');
  for (const issue of parsed.error.issues) {
    console.error(`  ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === 'production';
