# 3abaya Store

A bilingual (Arabic and English) online store for abayas in Lebanon, built as a monorepo: a Next.js 16 storefront, an Express 5 API, and shared packages.

The full spec, including API routes, data model and conventions, is in [Khamara-store-documentation.md](Khamara-store-documentation.md).

Developer documentation for the storefront, API, shared package, admin dashboard and setup is in [docs/](docs/README.md).

## Status

| Part                                                  | State           |
| ----------------------------------------------------- | --------------- |
| Public API: products, categories, search              | Done            |
| Sign-in (email and password) and role permissions     | Done            |
| Admin API: products, categories, photos, stock        | Done            |
| Cart API, with timed stock holds and guest carts      | Done            |
| Storefront                                            | In progress     |
| Checkout (COD, guest and customer)                    | Done            |
| Orders and admin dashboard                            | Done            |
| Loyalty card, points and admin customers              | Done            |
| Password reset, phone codes, Google and Apple sign-in | API not started |

## Getting started

You need Node.js 22.18 or newer, npm 10 or newer, and a [Supabase](https://supabase.com) project.

1. Install the packages and create your settings file:

   ```bash
   npm install
   cp .env.example .env
   ```

2. Fill in these values in `.env`. The comments in the file show the format, and the rest can wait.

   | Variable                                   | Where to find it in Supabase             |
   | ------------------------------------------ | ---------------------------------------- |
   | `DATABASE_URL`                             | Connect → Transaction pooler (port 6543) |
   | `DIRECT_URL`                               | Connect → Session pooler (port 5432)     |
   | `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL` | Project URL (same value for both)        |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`     | API keys → Publishable key               |
   | `SUPABASE_SECRET_KEY`                      | API keys → Secret key                    |

3. Set up the database and photo storage:

   ```bash
   npm run db:deploy       # create the tables
   npm run db:seed         # add sample categories, products and shipping zones
   npm run storage:setup   # create the bucket for product photos
   ```

4. Start the storefront and the API:

   ```bash
   npm run dev
   ```

   The storefront runs at http://localhost:3000 and the API at http://localhost:4000/api. To check the API, open http://localhost:4000/api/health.

### Create the first admin

Add a user in Supabase under **Authentication → Users**, with auto-confirm on. Then give them the Owner role:

```bash
npm run db:make-owner -- you@example.com
```

## Commands

| Command              | What it does                                                              |
| -------------------- | ------------------------------------------------------------------------- |
| `npm run dev`        | Run the storefront and API (`dev:web` or `dev:api` for one)               |
| `npm run check`      | Type-check, lint, check formatting and run the tests                      |
| `npm test`           | Run the tests only; they don't need a database                            |
| `npm run build`      | Build for production                                                      |
| `npm run db:migrate` | Create a migration after a schema change. Use a development database only |
| `npm run db:deploy`  | Apply existing migrations                                                 |
| `npm run db:studio`  | Browse the database                                                       |

## Project structure

```
apps/
  web/        Next.js storefront
  api/        Express API
packages/
  shared/     Validation rules, types and constants used by both apps
  db/         Prisma schema, migrations, client and sample data
  logger/     Structured logging
  queue/      Background jobs (not built yet)
```

## Keeping secrets safe

`.env` is ignored by Git and must never be committed. Anything starting with `NEXT_PUBLIC_` is visible to every visitor, so never use that prefix for a secret.
