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

const isProd = process.env.NODE_ENV === 'production';
const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

// A production build must not ship the demo data (any password opens the owner account,
// the admin PIN is 1234) or talk to the API without TLS. ALLOW_MOCK_BUILD=true is for
// demos and browser tests only.
if (isProd) {
  if (process.env.NEXT_PUBLIC_USE_MOCK === 'true' && process.env.ALLOW_MOCK_BUILD !== 'true') {
    throw new Error('NEXT_PUBLIC_USE_MOCK=true: refusing to build the demo data into production.');
  }
  const api = new URL(apiUrl);
  if (api.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(api.hostname)) {
    throw new Error(`NEXT_PUBLIC_API_URL must be https in production (got ${apiUrl}).`);
  }
}

const overHttps = process.env.NEXT_PUBLIC_APP_URL?.startsWith('https://') ?? false;

const origin = (url: string | undefined) => (url ? new URL(url).origin : undefined);

// Next.js adds inline scripts and styles of its own, so 'unsafe-inline' is needed until
// the pages move to per-request nonces. Everything else is closed down: no plugins, no
// framing, no <base>, forms post only to this site, and the browser may only connect to
// this site, the API and Supabase. Development also needs eval and the HMR socket.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? '' : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src ${["'self'", 'data:', 'blob:', origin(supabaseUrl)].filter(Boolean).join(' ')}`,
  "font-src 'self' data:",
  `connect-src ${["'self'", origin(apiUrl), origin(supabaseUrl), isProd ? undefined : 'ws:'].filter(Boolean).join(' ')}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isProd && overHttps ? ['upgrade-insecure-requests'] : []),
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  ...(isProd && overHttps
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }]
    : []),
];

const nextConfig: NextConfig = {
  // The browser tests build into their own folder, so they never disturb a running dev server.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  reactStrictMode: true,
  poweredByHeader: false,
  headers: () =>
    Promise.resolve([
      { source: '/:path*', headers: securityHeaders },
      // Photos and fonts in /public don't change per release. A day in the browser, and a
      // week of showing the old copy while a new one is fetched, so repeat visits are instant.
      {
        source: '/:folder(images|fonts|models)/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
        ],
      },
    ]),
  // Workspace packages ship TypeScript source; Next compiles them.
  transpilePackages: ['@abaya/shared'],
  images: {
    // AVIF is about a fifth smaller than WebP for photos; browsers without it get WebP.
    formats: ['image/avif', 'image/webp'],
    // Product photos change rarely, so the resized copies can be kept for a day.
    minimumCacheTTL: 86400,
    remotePatterns: supabaseUrl ? [new URL('/storage/v1/object/public/**', supabaseUrl)] : [],
  },
};

export default withNextIntl(nextConfig);
