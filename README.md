# 3abaya Store

Bilingual (AR/EN) e-commerce platform for abayas in Lebanon.
Monorepo: Next.js 16 (`apps/web`) + Express 5 (`apps/api`) + shared packages.

See [Khamara-store-documentation.md](Khamara-store-documentation.md) for the full spec.

```
apps/
  web/        Next.js 16 frontend
  api/        Express 5 backend + BullMQ workers
packages/
  shared/     Zod schemas, types, constants
  db/         Prisma schema, client, seeds
  queue/      BullMQ queue + job definitions
  logger/     Pino structured logging
```

## Getting started

```bash
npm install
cp .env.example .env         # then set DATABASE_URL (the API needs it to start)
docker compose up -d redis
npm run dev
```
