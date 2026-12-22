import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

// The repo has one .env at the root, but Next only looks in apps/web. Load just the
// web's variables from it, so API secrets (database, Supabase secret key) never get here.
const rootEnv = resolve(process.cwd(), '../../.env');
if (existsSync(rootEnv)) {
  for (const [key, value] of Object.entries(parseEnv(readFileSync(rootEnv, 'utf8')))) {
    const isWebVar = key.startsWith('NEXT_PUBLIC_') || key === 'SENTRY_AUTH_TOKEN';
    if (isWebVar && value) process.env[key] ??= value; // real env vars win
  }
}

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

// Product photos are served from Supabase Storage.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Workspace packages ship TypeScript source; Next compiles them.
  transpilePackages: ['@abaya/shared'],
  images: {
    remotePatterns: supabaseUrl ? [new URL('/storage/v1/object/public/**', supabaseUrl)] : [],
  },
};

export default withNextIntl(nextConfig);
