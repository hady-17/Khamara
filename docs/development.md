# Development guide

## Requirements

Node.js 22.18+ (the root `package.json` allows 20.9+), npm 10+, a Supabase project. Docker is
optional (Redis, which nothing uses yet).

## First run

```bash
npm install                 # also generates the Prisma client
cp .env.example .env        # one env file for the whole repo
npm run db:deploy           # tables
npm run db:seed             # sample catalogue and shipping zones
npm run storage:setup       # public bucket for product photos
npm run dev                 # web on :3000, API on :4000
```

Check the API at http://localhost:4000/api/health. Create your admin as described in
[admin.md](admin.md#getting-in).

## Environment variables

One `.env` at the repo root. `apps/web/next.config.ts` copies **only** `NEXT_PUBLIC_*` and
`SENTRY_AUTH_TOKEN` into the web build, so API secrets never reach the browser. The API
validates its settings at start (`apps/api/src/config/env.ts`) and refuses to run without the
required ones.

| Variable                                                           | Used by | Notes                                                           |
| ------------------------------------------------------------------ | ------- | --------------------------------------------------------------- |
| `NEXT_PUBLIC_APP_URL`                                              | web     | `http://localhost:3000`                                         |
| `NEXT_PUBLIC_API_URL`                                              | web     | `http://localhost:4000`; the web adds `/api`                    |
| `NEXT_PUBLIC_USE_MOCK`                                             | web     | `true`: offline mock data. `false`: real API                    |
| `NEXT_PUBLIC_DEFAULT_LOCALE`                                       | web     | `ar`                                                            |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | web     | Public by design. Also allows Supabase photos in `next/image`   |
| `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_AUTH_TOKEN`                      | web     | Optional                                                        |
| `DATABASE_URL`                                                     | api, db | **Required.** Pooled connection, port 6543                      |
| `DIRECT_URL`                                                       | db      | Port 5432, for migrations                                       |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY`                              | api     | **Required.** The secret key never gets a `NEXT_PUBLIC_` prefix |
| `PORT`                                                             | api     | Default 4000                                                    |
| `CORS_ORIGIN`                                                      | api     | Comma-separated allowed origins, e.g. `http://localhost:3000`   |
| `LOG_LEVEL`                                                        | api     | `debug` in development                                          |
| `TRUST_PROXY`                                                      | api     | Proxies in front of the API: `1` (default), `0` if none         |
| `REDIS_URL`                                                        | api     | Optional, unused for now                                        |
| `TWILIO_*`                                                         | api     | Optional, for phone codes (not built)                           |
| `SENTRY_DSN`                                                       | api     | Optional                                                        |

Never commit `.env`. After changing `NEXT_PUBLIC_*` values, restart `next dev`.

## Scripts

| Command                                           | What it does                                                                     |
| ------------------------------------------------- | -------------------------------------------------------------------------------- |
| `npm run dev` / `dev:web` / `dev:api`             | Run both apps, or one                                                            |
| `npm run check`                                   | Typecheck, lint, format check and tests: run before pushing                      |
| `npm test`                                        | Vitest, no database needed                                                       |
| `npm run typecheck`, `lint`, `lint:fix`, `format` | The pieces of `check`                                                            |
| `npm run build`                                   | Build web (Next) and API (tsup)                                                  |
| `npm run db:*`                                    | Database commands, see [shared-and-database.md](shared-and-database.md#commands) |
| `npm run storage:setup`                           | Create the photo bucket                                                          |
| `npm run pin:set -w apps/api -- <email> <pin>`    | Set an admin's PIN from the command line                                         |

A Husky pre-commit hook runs lint-staged: ESLint (`--max-warnings=0`) and Prettier on the
staged files. If ESLint fails the commit does not happen; fix it and commit again.

## Working without the API

Set `NEXT_PUBLIC_USE_MOCK=true` and run only `npm run dev:web`. Everything works against
localStorage. To reset, clear the `khamara-*` keys in the browser. To run against the API,
set it to `false` and run `npm run dev`.

## Code rules the linter enforces

- No unused variables (prefix with `_` to allow).
- Async handlers passed to `onSubmit`, `onChange` and similar must be wrapped:
  `onSubmit={(e) => void submit(e)}`.
- Type-only imports use `import type`; no inline `import('x').Type` annotations.
- Prettier formats everything; run `npm run format`.

## Tests

- `packages/shared/src/__tests__`: schemas and state machines.
- `apps/api/src/__tests__`: route tests per module (auth, catalogue, cart, checkout, orders,
  admin, loyalty) with services mocked.
- `apps/web/src/__tests__`: web logic and admin helpers.

Run one file with `npx vitest run path/to/file.test.ts`.

## Adding a feature: the usual order

1. **Shared**: schema and type. 2. **DB**: model change and `npm run db:migrate` (development
   database only). 3. **API**: service, controller, router with `requirePermission` and
   `validate`, mount it in `app.ts` or `admin.router.ts`, add a route test. 4. **Web**: a function
   in `lib/` with its mock, then the component and the strings in `en.json` **and** `ar.json`.
2. `npm run check`.

## Deploying

- **API**: `npm run build:api`, then `npm run start -w apps/api` (needs the env vars from the
  table above, set in the host's dashboard, not a file). It runs behind a proxy
  (`TRUST_PROXY`, default 1, says how many, so rate limits see real client IPs; use `0` if
  the API is reached directly). Apply migrations first with
  `npm run db:deploy`. Set `CORS_ORIGIN` to the storefront's real origin.
- **Web**: `npm run build:web` and `npm run start -w apps/web`, or a host such as Vercel, with
  the `NEXT_PUBLIC_*` variables and `NEXT_PUBLIC_USE_MOCK=false`. `NEXT_PUBLIC_API_URL` must be
  the API's public address.
- **Before launch**: replace the stand-in product photos in `apps/web/public/images/products`
  (see `apps/web/src/mocks/README.md`), set every admin's PIN, and review the CORS origin and
  Supabase auth settings (email confirmation, sign-up).

## Known gaps

Password reset, phone codes and Google/Apple sign-in; online payment (Whish) and bundles in the
UI; shipping-zone, audit-log, roles and settings admin pages (the permissions exist, the pages
don't); the `PUT /admin/pin` route; the `queue` package.
