import createMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';

// Next.js 16 "proxy" (formerly middleware.ts): locale detection + routing.
// Auth redirects for /account and /admin will be added here in Phase 4.
export default createMiddleware(routing);

export const config = {
  // Skip API routes, Next internals, and static files
  matcher: '/((?!api|_next|_vercel|.*\\..*).*)',
};
