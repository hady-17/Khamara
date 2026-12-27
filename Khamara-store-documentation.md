# 3abaya E-Commerce Platform

## Full Project Documentation

> **Version:** 1.1.0  
> **Last Updated:** December 16, 2026  
> **Author:** Hady Kaddourah  
> **Stack:** Next.js + Express.js + Supabase + TypeScript  

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Architecture Overview](#2-architecture-overview)
3. [Tech Stack & Dependencies](#3-tech-stack--dependencies)
4. [Monorepo Structure](#4-monorepo-structure)
5. [Detailed Folder & File Structure](#5-detailed-folder--file-structure)
6. [Data Model](#6-data-model)
7. [API Routes](#7-api-routes)
8. [Authentication & Authorization](#8-authentication--authorization)
9. [Core Business Logic](#9-core-business-logic)
10. [Frontend Architecture](#10-frontend-architecture)
11. [Logger System](#11-logger-system)
12. [Deployment Architecture](#12-deployment-architecture)
13. [Development Phases](#13-development-phases)
14. [Environment Variables](#14-environment-variables)
15. [Scripts & Commands](#15-scripts--commands)
16. [Testing Strategy](#16-testing-strategy)
17. [CI/CD Pipeline](#17-cicd-pipeline)

---

## 1. Project Overview

**3abaya** is a single-store e-commerce web application for selling abayas (physical goods) in Lebanon. The platform supports Arabic (RTL) and English, features immersive 3D animations and graphics, and is built as a monorepo with a frontend-first development approach.

### Key Features

- **Product Catalog** — Products with variants (size, color), bundles, and category tree navigation
- **Inventory Management** — Real-time stock tracking, timed cart holds, backorder support
- **Order Management** — Full order lifecycle with state machine, cancellation, returns, and refunds
- **Authentication** — Email/password, Google, Apple social login, and phone OTP via Twilio
- **Loyalty Program** — Loyalty card system with admin PIN-verified manual point adjustments
- **Zone-Based Shipping** — Admin-configured shipping zones for Lebanon
- **Payment** — Cash on Delivery (Phase 1), Whish Money (future)
- **Admin Dashboard** — Full CRUD, audit logging, RBAC with group-based roles
- **3D Animations** — Three.js-powered immersive product experiences
- **Bilingual** — Arabic (RTL) + English with full i18n support
- **Structured Logging** — Pino-based logger across all services

---

## 2. Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                        CLIENT (Browser)                     │
│                     Next.js 16 (App Router)                 │
│            React 19 · Tailwind CSS 4 · Three.js             │
│                   Deployed on Vercel                        │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTPS / REST
┌──────────────────────────▼──────────────────────────────────┐
│                     API SERVER                              │
│                  Express.js 5 (TypeScript)                  │
│          Deployed on Railway or Render                      │
│    ┌──────────┐  ┌──────────┐  ┌──────────────┐            │
│    │ Routes   │→ │Controller│→ │  Service      │            │
│    └──────────┘  └──────────┘  └──────┬───────┘            │
│                                       │                     │
│    ┌──────────────────────────────────▼───────────────┐     │
│    │  Prisma ORM 7  ←→  Supabase (Managed Postgres)  │     │
│    └──────────────────────────────────────────────────┘     │
│                                                             │
│    ┌───────────────┐    ┌────────────────────────────┐      │
│    │ BullMQ Workers│←──→│  Upstash Redis (Serverless)│      │
│    └───────────────┘    └────────────────────────────┘      │
└─────────────────────────────────────────────────────────────┘

External Services:
  • Supabase Auth (social login, OTP)
  • Supabase Storage (product images)
  • Twilio (phone OTP)
  • Sentry (error tracking)
  • GitHub Actions (CI/CD)
```

### Architecture Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Monorepo | npm workspaces | Shared types/schemas, single lockfile, simpler CI |
| Internal packages | `@abaya/*` export TypeScript source (no build step) | `tsx` runs them in dev, Next transpiles them, `apps/api` bundles them with tsup — edits show up without rebuilding packages |
| API style | REST | Simpler than GraphQL for <200 SKUs, CRUD-heavy |
| Database | Supabase (Postgres) | Managed DB + Auth + Storage + Realtime in one |
| ORM | Prisma | Type-safe queries, schema-driven migrations |
| Queue | BullMQ + Redis | Reliable job processing for holds, notifications |
| Deployment split | Vercel (web) + Railway (api) | Vercel can't run long-lived processes (workers) |
| State management | Zustand | Lightweight, no boilerplate, TypeScript-native |
| Styling | Tailwind CSS | Utility-first, RTL support, rapid prototyping |
| Validation | Zod | Shared schemas between frontend and backend |

---

## 3. Tech Stack & Dependencies

### Runtime Requirements

| Requirement | Minimum Version |
|-------------|-----------------|
| Node.js | 20.9+ (LTS recommended) |
| npm | 10+ |
| TypeScript | 5.5+ |

### Core Dependencies

#### Frontend (`apps/web`)

| Package | Version | Purpose |
|---------|---------|---------|
| `next` | `^16.5.0` | React framework (App Router, SSR/ISR) |
| `react` | `^19.0.0` | UI library |
| `react-dom` | `^19.0.0` | React DOM renderer |
| `typescript` | `^5.5.0` | Type safety |
| `tailwindcss` | `^4.3.5` | Utility-first CSS |
| `@tailwindcss/postcss` | `^4.3.5` | PostCSS integration for Tailwind v4 |
| `three` | `^0.170.0` | 3D graphics engine |
| `@react-three/fiber` | `^9.0.0` | React renderer for Three.js |
| `@react-three/drei` | `^10.7.8` | Helpers and abstractions for R3F |
| `zustand` | `^5.0.0` | Client-side state management |
| `next-intl` | `^4.3.0` | i18n — Arabic RTL + English |
| `zod` | `^4.6.6` | Schema validation (shared) |
| `@supabase/supabase-js` | `^2.110.0` | Supabase client (Auth, Storage) |
| `@supabase/ssr` | `^0.6.0` | Supabase SSR helpers for Next.js |
| `@sentry/nextjs` | `^11.10.0` | Error tracking & performance |

#### Backend (`apps/api`)

| Package | Version | Purpose |
|---------|---------|---------|
| `express` | `^5.3.0` | HTTP server framework |
| `typescript` | `^5.5.0` | Type safety |
| `@prisma/client` | `^7.9.0` | Database client (generated by the `prisma-client` generator into `packages/db/src/generated`) |
| `@prisma/adapter-pg` + `pg` | `^7.9.0` / `^8.13.0` | Prisma 7 driver adapter for Postgres |
| `prisma` | `^7.9.0` | ORM CLI + migration engine |
| `bullmq` | `^6.7.0` | Redis-backed job queue |
| `@upstash/redis` | `^1.34.0` | Serverless Redis client |
| `zod` | `^4.6.6` | Request/response validation |
| `@sentry/node` | `^11.10.0` | Error tracking |
| `helmet` | `^8.0.0` | HTTP security headers |
| `cors` | `^2.8.5` | CORS configuration |
| `compression` | `^1.8.0` | Response compression |
| `express-rate-limit` | `^7.5.0` | Rate limiting |
| `bcryptjs` | `^3.0.0` | Not used: Supabase Auth hashes passwords, and PINs use Node's scrypt |
| `@supabase/supabase-js` | `^2.120.1` | Sign-up, login, refresh, logout (server side) |
| `jose` | `^6.3.1` | Verifies Supabase access tokens |
| `sharp` | `^0.35.6` | Processes uploaded product photos |
| `twilio` | `^5.5.0` | SMS OTP via Twilio |
| `tsx` | `^4.19.0` | TypeScript execution + watch mode (dev) |
| `tsup` | `^9.0.0` | Production bundle (inlines `@abaya/*`, npm deps stay external) |

#### Shared Packages

| Package | Location | Purpose |
|---------|----------|---------|
| `@abaya/shared` | `packages/shared` | Zod schemas, TypeScript types, constants |
| `@abaya/db` | `packages/db` | Prisma schema, client, seed scripts |
| `@abaya/queue` | `packages/queue` | BullMQ job definitions + workers |
| `@abaya/logger` | `packages/logger` | Pino-based structured logging |

#### Logger (`packages/logger`)

| Package | Version | Purpose |
|---------|---------|---------|
| `pino` | `^10.4.0` | Structured JSON logger |
| `pino-pretty` | `^13.0.0` | Human-readable dev output |
| `pino-http` | `^11.0.0` | HTTP request logging middleware |

#### Dev Dependencies (Root / Shared)

| Package | Version | Purpose |
|---------|---------|---------|
| `vitest` | `^5.1.2` | Unit & integration testing |
| `@playwright/test` | `^1.53.0` | End-to-end testing |
| `eslint` | `^9.0.0` | Linting |
| `prettier` | `^3.4.0` | Code formatting |
| `husky` | `^9.1.0` | Git hooks |
| `lint-staged` | `^15.3.0` | Pre-commit lint runner |
| `@types/node` | `^22.0.0` | Node.js type definitions |
| `@types/express` | `^5.0.0` | Express type definitions |

---

## 4. Monorepo Structure

```
abaya-store/
├── apps/
│   ├── web/                    # Next.js 16 frontend
│   └── api/                    # Express.js 5 backend
├── packages/
│   ├── shared/                 # Zod schemas, TS types, constants
│   ├── db/                     # Prisma schema, client, seeds
│   ├── queue/                  # BullMQ job definitions + workers
│   └── logger/                 # Pino structured logging
├── .github/
│   └── workflows/              # CI/CD pipelines
├── docker-compose.yml          # Local Redis + dev services
├── package.json                # Root workspace config
├── tsconfig.base.json          # Shared TS config
├── .env.example                # Env template for the whole repo (see §14)
├── eslint.config.js            # Root ESLint config (ESLint 9 flat config)
├── .prettierrc                 # Prettier config
├── vitest.config.ts            # Root test config (runs {apps,packages}/*/src/**/*.test.ts)
└── README.md
```

### Workspace Configuration (`package.json`)

```json
{
  "name": "abaya-store",
  "private": true,
  "workspaces": [
    "apps/*",
    "packages/*"
  ],
  "scripts": {
    "dev": "npm run dev --workspaces --if-present",
    "dev:web": "npm run dev -w apps/web",
    "dev:api": "npm run dev -w apps/api",
    "build": "npm run build --workspaces --if-present",
    "build:web": "npm run build -w apps/web",
    "build:api": "npm run build -w apps/api",
    "lint": "eslint .",
    "format": "prettier --write .",
    "test": "vitest run",
    "test:e2e": "playwright test",
    "db:migrate": "npm run migrate -w packages/db",
    "db:seed": "npm run seed -w packages/db",
    "db:studio": "npm run studio -w packages/db"
  }
}
```

---

## 5. Detailed Folder & File Structure

### `apps/web/` — Next.js 16 Frontend

```
apps/web/
├── public/
│   ├── fonts/
│   ├── images/
│   └── models/                   # 3D model assets (.glb, .gltf)
├── src/
│   ├── app/
│   │   ├── [locale]/             # i18n dynamic segment
│   │   │   ├── layout.tsx        # Root layout (RTL/LTR, fonts)
│   │   │   ├── page.tsx          # Home / landing page
│   │   │   ├── products/
│   │   │   │   ├── page.tsx      # Product listing
│   │   │   │   └── [slug]/
│   │   │   │       └── page.tsx  # Product detail + 3D view
│   │   │   ├── cart/
│   │   │   │   └── page.tsx      # Cart page
│   │   │   ├── checkout/
│   │   │   │   └── page.tsx      # Checkout flow
│   │   │   ├── auth/
│   │   │   │   ├── login/
│   │   │   │   │   └── page.tsx
│   │   │   │   ├── register/
│   │   │   │   │   └── page.tsx
│   │   │   │   └── callback/
│   │   │   │       └── page.tsx  # OAuth callback
│   │   │   ├── account/
│   │   │   │   ├── page.tsx      # Profile overview
│   │   │   │   ├── orders/
│   │   │   │   │   └── page.tsx  # Order history
│   │   │   │   ├── addresses/
│   │   │   │   │   └── page.tsx  # Address management
│   │   │   │   └── loyalty/
│   │   │   │       └── page.tsx  # Loyalty card & points
│   │   │   └── admin/            # Admin dashboard (protected)
│   │   │       ├── layout.tsx    # Admin shell layout
│   │   │       ├── page.tsx      # Admin overview / stats
│   │   │       ├── products/
│   │   │       │   ├── page.tsx  # Product list (CRUD)
│   │   │       │   ├── new/
│   │   │       │   │   └── page.tsx
│   │   │       │   └── [id]/
│   │   │       │       └── page.tsx  # Edit product
│   │   │       ├── orders/
│   │   │       │   ├── page.tsx
│   │   │       │   └── [id]/
│   │   │       │       └── page.tsx
│   │   │       ├── customers/
│   │   │       │   └── page.tsx
│   │   │       ├── inventory/
│   │   │       │   └── page.tsx
│   │   │       ├── shipping/
│   │   │       │   └── page.tsx  # Shipping zone config
│   │   │       ├── loyalty/
│   │   │       │   └── page.tsx  # Loyalty management
│   │   │       ├── settings/
│   │   │       │   └── page.tsx  # Store config
│   │   │       └── audit-log/
│   │   │           └── page.tsx  # Audit trail viewer
│   │   └── api/                  # Next.js route handlers (if needed)
│   ├── components/
│   │   ├── ui/                   # Base UI components
│   │   │   ├── Button.tsx
│   │   │   ├── Input.tsx
│   │   │   ├── Modal.tsx
│   │   │   ├── Badge.tsx
│   │   │   ├── Card.tsx
│   │   │   ├── Select.tsx
│   │   │   ├── Table.tsx
│   │   │   ├── Toast.tsx
│   │   │   ├── Skeleton.tsx
│   │   │   └── Spinner.tsx
│   │   ├── layout/
│   │   │   ├── Header.tsx
│   │   │   ├── Footer.tsx
│   │   │   ├── Sidebar.tsx       # Admin sidebar
│   │   │   ├── MobileNav.tsx
│   │   │   └── LocaleSwitcher.tsx
│   │   ├── product/
│   │   │   ├── ProductCard.tsx
│   │   │   ├── ProductGrid.tsx
│   │   │   ├── VariantSelector.tsx
│   │   │   ├── ProductGallery.tsx
│   │   │   └── BundleCard.tsx
│   │   ├── cart/
│   │   │   ├── CartDrawer.tsx
│   │   │   ├── CartItem.tsx
│   │   │   └── CartSummary.tsx
│   │   ├── checkout/
│   │   │   ├── CheckoutForm.tsx
│   │   │   ├── AddressForm.tsx
│   │   │   ├── ShippingSummary.tsx
│   │   │   └── OrderConfirmation.tsx
│   │   ├── three/                # 3D components (React Three Fiber)
│   │   │   ├── Scene.tsx
│   │   │   ├── ProductModel.tsx
│   │   │   ├── HeroAnimation.tsx
│   │   │   └── TransitionEffect.tsx
│   │   └── admin/
│   │       ├── AdminTable.tsx
│   │       ├── StatsCard.tsx
│   │       ├── OrderTimeline.tsx
│   │       ├── PinDialog.tsx     # PIN entry for sensitive ops
│   │       └── AuditLogEntry.tsx
│   ├── hooks/
│   │   ├── useCart.ts
│   │   ├── useAuth.ts
│   │   ├── useProducts.ts
│   │   ├── useOrders.ts
│   │   └── useMediaQuery.ts
│   ├── stores/                   # Zustand stores
│   │   ├── cartStore.ts
│   │   ├── authStore.ts
│   │   └── uiStore.ts
│   ├── lib/
│   │   ├── api.ts                # API client (fetch wrapper)
│   │   ├── supabase/
│   │   │   ├── client.ts         # Browser Supabase client
│   │   │   └── server.ts         # Server-side Supabase client
│   │   ├── utils.ts              # General helpers
│   │   └── formatters.ts         # Currency, date, etc.
│   ├── mocks/                    # Mock data layer
│   │   ├── index.ts              # Mock data registry
│   │   ├── products.ts
│   │   ├── categories.ts
│   │   ├── orders.ts
│   │   └── README.md             # How to use mocks
│   ├── i18n/                     # next-intl setup
│   │   ├── routing.ts            # Locales, default locale, RTL helper
│   │   ├── request.ts            # Loads messages per request
│   │   └── navigation.ts         # Locale-aware Link, redirect, useRouter
│   ├── messages/                 # i18n translation files
│   │   ├── en.json
│   │   └── ar.json
│   ├── styles/
│   │   └── globals.css           # Tailwind import + @theme design tokens
│   └── proxy.ts                  # i18n routing + auth redirect (Next 16's renamed middleware.ts)
├── next.config.ts
├── postcss.config.mjs
├── tsconfig.json
├── vitest.config.ts
└── package.json
```

### `apps/api/` — Express.js 5 Backend

```
apps/api/
├── src/
│   ├── index.ts                  # Server entry — bootstrap Express
│   ├── app.ts                    # Express app setup (middleware stack)
│   ├── lib/
│   │   ├── access-token.ts       # Verifies Supabase access tokens (JWKS)
│   │   ├── supabase.ts           # Server-side Supabase client factory
│   │   ├── product-images.ts     # Process, store and delete product photos
│   │   ├── audit.ts              # recordAudit(): audit entry in the same transaction
│   │   ├── prisma-error.ts       # Duplicate / missing / referenced rows → 409 / 404
│   │   └── http-error.ts         # HttpError class thrown by routes/services
│   ├── config/
│   │   ├── env.ts                # Environment variable validation (Zod)
│   │   ├── cors.ts               # CORS config
│   │   └── rate-limit.ts         # Rate limiter config
│   ├── middleware/
│   │   ├── auth.ts               # JWT / Supabase token verification
│   │   ├── rbac.ts               # Role-based access control guard
│   │   ├── validate.ts           # Zod validation middleware
│   │   ├── error-handler.ts      # Global error handler
│   │   └── request-id.ts         # Attach unique request ID
│   ├── modules/
│   │   ├── product/
│   │   │   ├── product.router.ts
│   │   │   ├── product.controller.ts
│   │   │   ├── product.service.ts
│   │   │   ├── product.mapper.ts     # DB rows → API shapes
│   │   │   ├── product.search.ts     # Text search (raw SQL)
│   │   │   ├── product.admin.*.ts    # Admin router, controller, service, validator
│   │   │   └── product.validator.ts
│   │   ├── category/
│   │   │   ├── category.router.ts
│   │   │   ├── category.controller.ts
│   │   │   ├── category.service.ts
│   │   │   ├── category.tree.ts      # Tree building, descendants
│   │   │   ├── category.admin.*.ts   # Admin router, controller, service, validator
│   │   │   └── category.validator.ts
│   │   ├── cart/
│   │   │   ├── cart.router.ts
│   │   │   ├── cart.controller.ts
│   │   │   ├── cart.service.ts
│   │   │   ├── cart.holds.ts         # Reserve / release stock (SQL)
│   │   │   └── cart.validator.ts
│   │   ├── order/
│   │   │   ├── order.router.ts
│   │   │   ├── order.controller.ts
│   │   │   ├── order.service.ts
│   │   │   ├── order.validator.ts
│   │   │   └── order.state-machine.ts  # Order status transitions
│   │   ├── auth/
│   │   │   ├── auth.router.ts
│   │   │   ├── auth.controller.ts
│   │   │   ├── auth.service.ts
│   │   │   ├── auth.errors.ts        # Supabase Auth errors → HttpError
│   │   │   └── auth.validator.ts
│   │   ├── user/
│   │   │   ├── user.router.ts
│   │   │   ├── user.controller.ts
│   │   │   ├── user.service.ts
│   │   │   └── user.validator.ts
│   │   ├── inventory/
│   │   │   ├── inventory.router.ts
│   │   │   ├── inventory.controller.ts
│   │   │   ├── inventory.service.ts
│   │   │   └── inventory.validator.ts
│   │   ├── shipping/
│   │   │   ├── shipping.router.ts
│   │   │   ├── shipping.controller.ts
│   │   │   ├── shipping.service.ts
│   │   │   └── shipping.validator.ts
│   │   ├── loyalty/
│   │   │   ├── loyalty.router.ts
│   │   │   ├── loyalty.controller.ts
│   │   │   ├── loyalty.service.ts
│   │   │   └── loyalty.validator.ts
│   │   ├── payment/
│   │   │   ├── payment.router.ts
│   │   │   ├── payment.controller.ts
│   │   │   ├── payment.service.ts
│   │   │   └── payment.validator.ts
│   │   ├── admin/
│   │   │   ├── admin.router.ts
│   │   │   ├── admin.controller.ts
│   │   │   └── admin.service.ts
│   │   ├── audit/
│   │   │   ├── audit.router.ts
│   │   │   ├── audit.controller.ts
│   │   │   └── audit.service.ts
│   │   └── health/
│   │       └── health.router.ts  # GET /api/health
│   ├── workers/                  # BullMQ workers
│   │   ├── index.ts              # Worker bootstrap
│   │   ├── cart-hold.worker.ts   # Releases expired cart holds every minute (timer, no Redis)
│   │   ├── order.worker.ts       # Order processing jobs
│   │   └── notification.worker.ts # Email/SMS notifications
│   └── types/
│       └── express.d.ts          # Express type augmentation
├── tsconfig.json
├── vitest.config.ts
└── package.json
```

### `packages/shared/`

```
packages/shared/
├── src/
│   ├── index.ts                  # Barrel export
│   ├── schemas/                  # Zod schemas (shared validation)
│   │   ├── product.schema.ts
│   │   ├── cart.schema.ts
│   │   ├── order.schema.ts
│   │   ├── user.schema.ts
│   │   ├── auth.schema.ts
│   │   ├── shipping.schema.ts
│   │   ├── loyalty.schema.ts
│   │   └── common.schema.ts      # Pagination, ID, etc.
│   ├── types/
│   │   ├── product.types.ts      # Inferred from Zod schemas
│   │   ├── order.types.ts
│   │   ├── user.types.ts
│   │   ├── cart.types.ts
│   │   ├── api.types.ts          # ApiSuccess, ApiError, Paginated, paginationMeta()
│   │   └── enums.ts              # Const tuples + union types (OrderStatus, PaymentMethod, …)
│   ├── constants/
│   │   ├── order-status.ts       # ORDER_TRANSITIONS, canTransition(), requiresPin()
│   │   ├── roles.ts              # Permissions ("products:read"), OWNER_ROLE, hasPermission()
│   │   └── config.ts             # Currency, locales, pagination, auth limits
│   └── __tests__/                # Vitest: state machine, permissions, schemas
├── tsconfig.json
└── package.json
```

### `packages/db/`

```
packages/db/
├── prisma/
│   ├── schema.prisma             # Full database schema
│   ├── migrations/               # Migrations (init includes CHECKs, RLS, sequence start)
│   ├── seed.ts                   # Idempotent dev seed (config, Owner role, zones, catalog)
│   └── make-owner.ts             # Grants the Owner role (npm run db:make-owner)
├── src/
│   ├── index.ts                  # Prisma client singleton (pg driver adapter) + type exports
│   ├── generated/prisma/         # Generated client (gitignored, `prisma generate` on install)
│   └── __tests__/enums.test.ts   # Prisma enums ↔ @abaya/shared
├── prisma.config.ts              # Prisma 7 config: schema, migrations, seed, datasource URL
├── tsconfig.json
└── package.json
```

### `packages/queue/`

```
packages/queue/
├── src/
│   ├── index.ts                  # Queue + worker exports
│   ├── connection.ts             # Redis/Upstash connection config
│   ├── queues/
│   │   ├── cart-hold.queue.ts    # Cart hold expiry queue
│   │   ├── order.queue.ts        # Order processing queue
│   │   └── notification.queue.ts # Notification dispatch queue
│   └── jobs/
│       ├── cart-hold.job.ts      # Job payload types
│       ├── order.job.ts
│       └── notification.job.ts
├── tsconfig.json
└── package.json
```

### `packages/logger/`

```
packages/logger/
├── src/
│   ├── index.ts                  # Public exports
│   ├── logger.ts                 # Factory: createLogger(service, options)
│   ├── http.ts                   # httpLogger() — pino-http middleware + request context
│   ├── transports.ts             # Console (dev pretty), JSON stdout (prod)
│   ├── context.ts                # AsyncLocalStorage: requestId, userId
│   ├── redact.ts                 # Censored paths (auth headers, password, pin, otp, tokens)
│   └── levels.ts                 # debug, info, warn, error, fatal
├── tsconfig.json
└── package.json
```

### `.github/workflows/`

```
.github/
└── workflows/
    ├── ci.yml                    # Lint + type-check + unit tests
    ├── e2e.yml                   # Playwright E2E tests
    ├── deploy-web.yml            # Deploy Next.js to Vercel
    └── deploy-api.yml            # Deploy Express to Railway/Render
```

---

## 6. Data Model

### Entity Relationship Summary

```
User ──< Address
User ──< Order ──< OrderItem ──> Variant
User ──< Cart ──< CartItem ──> Variant
User ──< LoyaltyCard ──< LoyaltyTx
Category (self-referencing tree) ──< Product ──< Variant ──< Inventory
Product ──< ProductImage >── Variant (optional, colour-specific photos)
Product ──< BundleItem >── Bundle
Order ──< Payment
OrderItem ──< Return (returns are per item)
ShippingZone (standalone, admin-configured)
AuditLog (standalone, all admin actions)
StoreConfig (singleton, store settings)
```

### Prisma Models

| Model | Purpose | Key Fields |
|-------|---------|------------|
| **User** | Customer & admin accounts | `id`, `email`, `phone`, `full_name`, `role_group_id`, `pin_hash` |
| **RoleGroup** | Group-based RBAC | `id`, `name`, `permissions` (JSON) |
| **Address** | Delivery addresses | `id`, `user_id`, `label`, `line1`, `city`, `region`, `is_default` |
| **Category** | Self-referencing tree | `id`, `name_en`, `name_ar`, `slug`, `parent_id`, `sort_order` |
| **Product** | Abaya product | `id`, `name_en`, `name_ar`, `slug`, `description_en`, `description_ar`, `category_id`, `is_active`, `base_price` |
| **ProductImage** | Ordered product photos (Supabase Storage URLs) | `id`, `product_id`, `variant_id` (nullable), `url`, `alt_en`, `alt_ar`, `sort_order` |
| **Variant** | Size/color combo | `id`, `product_id`, `sku`, `size`, `color`, `price_override`, `is_active` |
| **Inventory** | Stock per variant | `id`, `variant_id`, `quantity`, `reserved_quantity`, `warehouse` |
| **Bundle** | Product bundle | `id`, `name_en`, `name_ar`, `slug`, `discount_type`, `discount_value` |
| **BundleItem** | Bundle ↔ Product join | `id`, `bundle_id`, `product_id`, `quantity` |
| **Cart** | Shopping cart | `id`, `user_id` (nullable for guest), `session_id`, `expires_at` |
| **CartItem** | Cart line item | `id`, `cart_id`, `variant_id`, `quantity`, `hold_expires_at` |
| **Order** | Customer order | `id`, `order_number`, `user_id`, `status`, `currency`, `subtotal`, `shipping_fee`, `total`, `address_snapshot`, `notes` |
| **OrderItem** | Order line item | `id`, `order_id`, `variant_id`, `quantity`, `unit_price`, `product_snapshot` |
| **Payment** | Payment record | `id`, `order_id`, `method` (COD / WHISH), `status`, `amount`, `reference` |
| **ShippingZone** | Delivery zones | `id`, `name_en`, `name_ar`, `regions` (JSON), `fee`, `est_days` |
| **LoyaltyCard** | Customer loyalty | `id`, `user_id`, `card_number`, `points_balance` |
| **LoyaltyTx** | Points transactions | `id`, `loyalty_card_id`, `points`, `type` (EARN/REDEEM/MANUAL), `admin_id`, `note` |
| **Return** | Per-item return requests | `id`, `order_id`, `order_item_id`, `quantity`, `reason`, `status` (REQUESTED/APPROVED/REJECTED/REFUNDED), `admin_id`, `refund_amount` |
| **AuditLog** | Admin action log | `id`, `admin_id`, `action`, `entity`, `entity_id`, `before` (JSON), `after` (JSON), `ip` |
| **StoreConfig** | Store settings singleton | `id`, `store_name`, `cart_hold_minutes`, `loyalty_points_per_usd`, `default_locale` |

### Stock Reservation (Atomic SQL)

To prevent race conditions on concurrent add-to-cart:

```sql
UPDATE "inventory"
SET "reserved_quantity" = "reserved_quantity" + @qty
WHERE "variant_id" = @variantId
  AND ("quantity" - "reserved_quantity") >= @qty
RETURNING *;
```

Verified against Postgres: 25 concurrent single-unit reservations on a variant with 10 in stock → exactly 10 succeed.

### Database Conventions

| Concern | Convention |
|---------|-----------|
| Naming | Prisma models PascalCase / fields camelCase; Postgres tables and columns snake_case via `@@map` / `@map` (e.g. `Inventory.reservedQuantity` → `inventory.reserved_quantity`) |
| IDs | UUID everywhere. `User.id` has no default: it is the Supabase Auth user id |
| Timestamps | `timestamptz`. The database time zone must be UTC (Supabase's default): Prisma's driver sends times without a zone |
| Integrity | CHECK constraints in the init migration: no negative stock/money, positive quantities, `store_config` singleton (`id = 1`), carts must have a user or session, bundle percentage ≤ 100; partial unique index for one default address per user |
| Order numbers | `orders.order_number` sequence starts at 10001 |
| Row Level Security | Enabled (no policies) on every table so Supabase's anon/authenticated roles can't reach data through the REST API; the API connects as `postgres`, which bypasses RLS. **New tables in later migrations must enable RLS too.** |
| Extra models | `OrderStatusEvent` (status history for the admin order timeline) |
| Enum sync | `packages/db/src/__tests__/enums.test.ts` fails if Prisma enums drift from `@abaya/shared` |

If 0 rows returned → insufficient stock → reject the add-to-cart.

---

## 7. API Routes

### Public Routes

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/products` | List products (paginated, filterable) |
| `GET` | `/api/products/:slug` | Product detail + variants |
| `GET` | `/api/products/search?q=` | Full-text search |
| `GET` | `/api/categories` | Category tree |
| `GET` | `/api/categories/:slug/products` | Products by category |
| `GET` | `/api/bundles` | Bundles on show: switched on, with every product in them on too. Each has its pieces (as product cards, with quantities), the set price (`subtotal`, `discount`, `total`, from each product's `basePrice`; a size or colour with its own price isn't counted) and whether every piece is in stock |
| `GET` | `/api/bundles/:slug` | One bundle, as above. 404 if it doesn't exist or isn't on show |
| `GET` | `/api/shipping-zones` | Available shipping zones |

**Catalog query rules** (schemas in `packages/shared/src/schemas/product.schema.ts`):

| Concern | Behaviour |
|---------|-----------|
| Filters | `category`, `size`, `color`, `minPrice`, `maxPrice` (USD cents), `inStock=true`. All variant filters must match the **same** active variant |
| Category | Includes everything nested under it. Unknown slug: empty list on `/products`, 404 on `/categories/:slug/products` |
| Price filter | Uses what the customer pays: the variant's `priceOverride`, else `basePrice`. Price sorting uses `basePrice` |
| Sort | `sort=newest` (default), `price_asc`, `price_desc`, `name` (with `locale=ar\|en`, default `ar`) |
| Paging | `page`, `pageSize` (default 24, max 100) → `{ data, meta: { page, pageSize, total, totalPages } }` |
| Images | Lists return the first two per product; the detail returns all |
| Search | Every word must match names, descriptions, category, colour or SKU; name matches first. Ignores case, short vowels and common Arabic spelling variants (أ/ا, ة/ه, ى/ي). Partial-word matching, not Postgres full-text. `search` can't be used as a product slug |
| Visibility | Inactive products return 404 and inactive variants are left out |

### Cart Routes (Guest + Authenticated)

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/cart` | Get current cart |
| `POST` | `/api/cart/items` | Add item to cart (holds stock for signed-in customers; guest carts hold none) |
| `PATCH` | `/api/cart/items/:id` | Update quantity |
| `DELETE` | `/api/cart/items/:id` | Remove item (releases hold) |
| `POST` | `/api/cart/merge` | Merge guest cart into user cart |

| Concern | Behaviour |
|---------|-----------|
| Whose cart | The customer's if `Authorization` is sent, otherwise the guest cart named by the `X-Cart-Session` header |
| Guest session | The first add returns a `sessionId`. The storefront keeps it and sends it back as `X-Cart-Session`. If a response has a different one, use the new one |
| After sign-in | Call `POST /api/cart/merge` with `{ sessionId }`, then forget the session. Safe to repeat |
| Responses | Every route returns the whole cart. Items that are no longer on sale are gone from it |
| Ended holds | The item stays, with `holdExpiresAt: null`. It can still sell out: if `variant.availableQuantity < quantity`, show "only N left" or "sold out". Sending `PATCH` with a quantity (even the same one) holds it again |
| `availableQuantity` | Doesn't include units this item is holding. The most a customer can set is `quantity + availableQuantity` while it's held, or `availableQuantity` once it isn't; never above 10 |
| Errors | `OUT_OF_STOCK` (with `available`), `CART_LIMIT` (with `max`, `inCart`), both 409 |

### Auth Routes

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/auth/register` | Email/password registration |
| `POST` | `/api/auth/login` | Email/password login |
| `POST` | `/api/auth/forgot-password` | Email a reset link: `{ email, locale? }`. Always 204, so it doesn't reveal who has an account |
| `POST` | `/api/auth/reset-password` | `{ tokenHash, password }` from the link. Returns a new session; every other session is ended. `INVALID_RESET_LINK` if the link is used up or expired |
| `POST` | `/api/auth/otp/send` | Send phone OTP via Twilio |
| `POST` | `/api/auth/otp/verify` | Verify phone OTP |
| `POST` | `/api/auth/social` | Social login callback handler |
| `POST` | `/api/auth/refresh` | Refresh access token |
| `POST` | `/api/auth/logout` | Logout / revoke session |

### Shipping Zone Routes (Public)

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/shipping-zones` | Active zones with regions, fees and estDays. Sorted by `sortOrder` then `nameEn`. Regions filtered to `LEBANON_REGIONS` |

### Checkout Routes

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `POST` | `/api/checkout` | Required | Create order from cart (authenticated customer) |
| `POST` | `/api/checkout/guest` | None | Guest checkout (contact details required in body) |

**Rate limit:** 20 requests per 15 minutes per IP (`checkoutLimiter`).

#### Checkout behaviour

1. Find and lock the cart (by `userId` for customers, `sessionId` for guests). If empty or already ordered → 409 `CART_EMPTY`.
2. Load items ordered by `variantId` (deadlock-safe). Off-sale items → 409 `ITEM_UNAVAILABLE` with `variantIds`.
3. Validate the shipping zone is active and covers the address region → 400 `NO_DELIVERY`.
4. Build product and address snapshots. `imageUrl` is the variant's own image, else the product cover.
5. If `expectedTotal` is provided and doesn't match `subtotal + shippingFee` → 409 `TOTAL_CHANGED` with `{subtotal, shippingFee, total}`.
6. Take stock for each item. Held items (even past expiry, until actually freed) decrement both `quantity` and `reserved_quantity`. Unheld items decrement `quantity` only where `quantity - reserved_quantity ≥ units`.
7. If stock is short, end expired holds on the short variants and retry once → 409 `OUT_OF_STOCK` with `items[{variantId, available}]`.
8. Create the order with items, a COD payment for the total, and a `PENDING` event. Delete the cart.
9. The whole operation runs in one Prisma `$transaction` (15 s timeout). A second click waits on the lock and finds no cart.

**Customer checkout** (`POST /checkout`): phone from `contact.phone ?? user.phone` (else 400 `PHONE_REQUIRED`). Address from `addressId` (must belong to the user) or inline `address`. Name from `contact.fullName ?? user.fullName`.

**Guest checkout** (`POST /checkout/guest`): `contact.fullName` and `contact.phone` are required. `contact.email` is optional and stored as `guestEmail`. `sessionId` identifies the guest cart.

**Payment:** phase 1 is COD only (`paymentMethod` defaults to `'COD'`). The body schema rejects any other method.

**Order number:** auto-incrementing integer starting at 10001 (plain number, e.g. `"10234"`).

**`expectedTotal`:** optional field in both schemas. Shipping included. Prevents surprise charges when prices or the cart change between page load and submit.

### Customer Account Routes (Authenticated)

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/account/profile` | Get profile |
| `PATCH` | `/api/account/profile` | Change name, phone (stored as `+961…`) or language; only what's sent changes. 409 if the phone belongs to another account |
| `GET` | `/api/account/addresses` | List addresses, the default first |
| `POST` | `/api/account/addresses` | Add address. The first one is the default; up to 20 (`TOO_MANY_ADDRESSES`) |
| `PATCH` | `/api/account/addresses/:id` | Update address. `isDefault: true` moves the default here; it can't be unset, only moved |
| `DELETE` | `/api/account/addresses/:id` | Delete address (204). Deleting the default makes the oldest remaining one the default. Someone else's address is a 404 |
| `GET` | `/api/account/orders` | Order history (paginated, newest first) |
| `GET` | `/api/account/orders/:id` | Order detail (404 for another customer's order) |
| `GET` | `/api/account/loyalty` | Loyalty card & last 100 transactions. The card is created the first time it's asked for |

### Admin Routes (Authenticated + RBAC)

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/admin/dashboard` | Last 30 days of sales by UTC day, previous 30 days' sales, order counts per status, 10 recent orders (needs `dashboard:read`) |
| `CRUD` | `/api/admin/products` | Product management |
| `CRUD` | `/api/admin/categories` | Category management |
| `GET` | `/api/admin/bundles` | Every bundle, switched off ones too, with whether it is `isVisible` and whether each product is on (`bundles:read`) |
| `GET` | `/api/admin/bundles/:id` | One bundle |
| `POST` | `/api/admin/bundles` | Add one (`bundles:write`): `slug`, names, `discountType` (`PERCENTAGE` 1-100, or `FIXED` in cents) with `discountValue`, `isActive`, and at least two different `items` (`productId`, `quantity` up to 10; up to 12 products). A fixed discount must be less than what the pieces cost together. A used slug is 409 |
| `PATCH` | `/api/admin/bundles/:id` | Change some fields. Sending `items` replaces the whole list. The discount is checked against the type and products it ends up with |
| `DELETE` | `/api/admin/bundles/:id` | Delete a bundle; its products stay. All changes are in the audit log. None needs the PIN, as bundles aren't charged for yet |
| `GET` | `/api/admin/orders` | All orders (`?page&pageSize&status&q`; `q` matches order number, email, name) |
| `GET` | `/api/admin/orders/:id` | Order detail with email, cancel reason and status history |
| `POST` | `/api/admin/orders` | Enter an order taken by phone or in person, for an account (`customerId`) or a guest (`guest`). Cash on delivery; takes stock like checkout |
| `PATCH` | `/api/admin/orders/:id/items/:itemId` | Change an item's quantity (PIN). Only `PENDING` or `CONFIRMED` orders (`ORDER_LOCKED`); totals and the unpaid payment follow; stock is taken or returned |
| `DELETE` | `/api/admin/orders/:id/items/:itemId` | Remove an item (PIN, in the body). The last item can't be removed (`LAST_ITEM`): cancel the order |
| `PATCH` | `/api/admin/orders/:id/status` | Update order status |
| `POST` | `/api/admin/orders/:id/cancel` | Cancel order and return its items to stock (once only) |
| `GET` | `/api/admin/shipping-zones` | Every zone, switched-off ones too, with `isActive` and `sortOrder` (`shipping:read`) |
| `POST` | `/api/admin/shipping-zones` | Add a zone, put last in the list (`shipping:write`) |
| `PATCH` | `/api/admin/shipping-zones/:id` | Change fee, regions, name, days, `isActive`, `sortOrder`. The last active zone can't be switched off (`LAST_ZONE`) |
| `DELETE` | `/api/admin/shipping-zones/:id` | 204. Refused if orders used the zone (`ZONE_IN_USE`: switch it off instead) or it is the last active one |
| `GET` | `/api/admin/inventory` | Inventory overview |
| `PATCH` | `/api/admin/inventory/:variantId` | Update stock (needs the admin's `pin` in the body) |
| `GET` | `/api/admin/customers` | Customer list (`?q=` matches name, email, phone; up to 200). Customers are accounts without a role |
| `GET` | `/api/admin/customers/:id` | Customer detail |
| `POST` | `/api/admin/loyalty/:userId/adjust` | Add or remove points by hand. Needs `loyalty:write` and the admin's PIN. The balance can't go below zero (`NOT_ENOUGH_POINTS`); a wrong PIN is `INVALID_PIN` (403) |
| `GET` | `/api/admin/returns?orderId=` | Returns of one order (`returns:read`) |
| `POST` | `/api/admin/returns` | Log a return for one order item (`returns:write`, no PIN). Only `DELIVERED` orders; `RETURN_TOO_MANY` if it exceeds what's left to return (rejected returns don't count) |
| `PATCH` | `/api/admin/returns/:id` | Move a return along (`returns:write`). `APPROVED` and `REFUNDED` need the PIN; `REFUNDED` needs `refundAmount` (at most unit price × quantity), puts the units back in stock, and moves the order to `RETURNED` when every item is back |
| `GET` | `/api/admin/audit-log` | Audit trail, newest first (`audit:read`). Filters: `entity`, `entityId`, `adminId`, `action` (start of it, e.g. `order.`), `from`, `to`; `page`, `pageSize`. Read-only: entries are written by the changes themselves |
| `GET` | `/api/admin/roles` | Roles with their permissions and how many accounts have each (`roles:read`) |
| `POST` | `/api/admin/roles` | Create a role: `{ name, permissions, pin }` (`roles:write`) |
| `PATCH` | `/api/admin/roles/:id` | Rename it or change its permissions (PIN). The built-in Owner role is fixed (`ROLE_LOCKED`) |
| `DELETE` | `/api/admin/roles/:id` | 204, PIN in the body. Refused while accounts have it (`ROLE_IN_USE`) |
| `GET` | `/api/admin/users` | Admin accounts: everyone who has a role (`users:read`) |
| `POST` | `/api/admin/users` | Give a role to an account by email: `{ email, roleId, pin }` (`users:write`). They must have signed up; a confirmed Supabase login that never opened the store is given a store account. `ALREADY_STAFF` if they have a role |
| `PATCH` | `/api/admin/users/:id` | Change the role or switch the account off (PIN). Takes effect on their next request |
| `DELETE` | `/api/admin/users/:id` | Takes the role away (PIN, in the body): an ordinary customer again, and their PIN is cleared |
| `GET` | `/api/admin/settings` | Store name, cart hold minutes (1-1440), loyalty points per USD (0 turns earning off), default language (`settings:read`) |
| `PATCH` | `/api/admin/settings` | Change any of them (`settings:write`). Cart holds and point earning read them on every use, so a change applies at once; the old and new values go to the audit log |
| `PUT` | `/api/admin/pin` | Set the signed-in admin's PIN (204). Changing it needs `currentPin`. Only accounts with a role |

**Admin products and categories** (built; `products:*` and `categories:*` permissions):

| Method | Path | Notes |
|--------|------|-------|
| `GET` | `/api/admin/products` | `q`, `category`, `isActive`, `page`, `pageSize`. Includes inactive products |
| `POST` | `/api/admin/products` | Product with its variants (at least one, each with `initialStock`) and images |
| `GET` `PATCH` `DELETE` | `/api/admin/products/:id` | `PATCH` and `DELETE` need `pin` and `reason` in the body (see below). Delete is refused while the product is in a bundle |
| `POST` | `/api/admin/products/:id/variants` | |
| `PATCH` `DELETE` | `/api/admin/products/:id/variants/:variantId` | Both need `pin` and `reason`, also for removing one size or colour. The last variant can't be deleted |
| `POST` | `/api/admin/products/:id/images/upload` | The request body is the file itself (JPEG, PNG or WebP, up to 10 MB), not a form. Optional `?variantId=`. Added after the existing images |
| `POST` | `/api/admin/products/:id/images` | Adds an image hosted elsewhere, by `url` |
| `PATCH` `DELETE` | `/api/admin/products/:id/images/:imageId` | Both need `pin` and `reason`. Deleting also removes an uploaded file, unless another image uses it |
| `GET` `POST` | `/api/admin/categories` | |
| `PATCH` `DELETE` | `/api/admin/categories/:id` | Can't be moved inside itself; only empty categories can be deleted |

**PIN and reason:** changing or removing something that already exists (editing or deleting a product, a variant, which is one size and colour, or a photo) needs the admin's `pin` and a `reason` of 3-500 characters in the request body; `DELETE` carries them in a JSON body. A wrong PIN is `403 INVALID_PIN` and changes nothing. The reason is kept in the audit log, in the entry's `after.reason`. Adding things (a new product, a variant, a photo) needs neither. Stock changes (Inventory, below) need the PIN, with an optional `reason`.

Changes to a product, variant or image return the whole updated product. A product can have up to 20 images.

**Product photos:** uploads are re-encoded to WebP, at most 2000 px on the longest side, turned upright, with metadata (including GPS position) removed. They live in the public Supabase bucket `product-images`, which `npm run storage:setup` creates; run it once per Supabase project.

**Inventory** (built; `inventory:*` permissions):

| Method | Path | Notes |
|--------|------|-------|
| `GET` | `/api/admin/inventory` | One row per variant, lowest stock first. `q`, `maxAvailable` (0 = sold out), `page`, `pageSize` |
| `PATCH` | `/api/admin/inventory/:variantId` | Either `{ adjustment: -3 }` (add or remove) or `{ quantity: 12 }` (recount), and the admin's `pin` (a wrong one is `403 INVALID_PIN` and changes nothing), with an optional `reason` for the audit log. Refused if it would go below zero or below what's held in carts |

---

## 8. Authentication & Authorization

### Authentication Methods

| Method | Provider | Flow |
|--------|----------|------|
| Email + Password | Supabase Auth | Standard sign-up/sign-in |
| Google | Supabase Auth (OAuth) | Redirect → callback → session |
| Apple | Supabase Auth (OAuth) | Redirect → callback → session |
| Phone OTP | Supabase Auth + Twilio | Send SMS → verify code → session |

### How Sign-In Works

| Concern | Behaviour |
|---------|-----------|
| Who issues tokens | Supabase Auth. The API wraps register, login, refresh and logout, and never stores passwords |
| Sending the token | `Authorization: Bearer <accessToken>`. When it expires, `POST /api/auth/refresh` with `{ refreshToken }` returns a new pair. Supabase Auth decides whether an old refresh token is still accepted: in this project the same one was still accepted 16 seconds later, so the app always uses the newest one |
| Checking the token | `authenticate` verifies signature, issuer, audience and expiry locally, using Supabase's public keys |
| Store account | The `users` row is created on first sign-in, always as a customer with no role |
| Permissions | Read from the database on every request, so disabling an account (`is_active`) or changing a role applies immediately |
| Protecting a route | `authenticate`, then `requirePermission('products:write')` |
| Register | Returns `{ session: null }` until the email is confirmed. The answer is the same for an email that's already registered |
| Logout | Ends that session; its access token keeps working until it expires (1 hour by default in Supabase) |
| Error codes | `INVALID_CREDENTIALS`, `EMAIL_NOT_CONFIRMED`, `ACCOUNT_DISABLED`, `WEAK_PASSWORD`, `UNAUTHORIZED`, `TOO_MANY_REQUESTS` |

**Password reset** (needs one setting in Supabase, or the link won't work):

1. Authentication → URL Configuration → Redirect URLs: add `<NEXT_PUBLIC_APP_URL>/ar/auth/reset-password` and `<NEXT_PUBLIC_APP_URL>/en/auth/reset-password` (a wildcard like `<NEXT_PUBLIC_APP_URL>/**` also works).
2. Authentication → Email Templates → *Reset Password*: make the link `<a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}">Reset password</a>`. The default template links through Supabase and puts the session in the address, which the API can't use.
3. The API reads `NEXT_PUBLIC_APP_URL` (the same variable the web app uses) to build the link.

The customer asks for the link on `/auth/forgot-password` and chooses the password on `/auth/reset-password?token_hash=…`. The API checks the code with Supabase (`verifyOtp`, type `recovery`), sets the password, ends all of the account's sessions, and signs them in again. A reset link works once.

**First admin:** create the user in Supabase (Authentication → Users → Add user, with auto-confirm), then run `npm run db:make-owner -- you@example.com`. There is no API route that can do this.

**Before launch:** set up custom SMTP in Supabase. Its built-in email service is only meant for testing.

### RBAC (Role-Based Access Control)

- **Group-based roles** stored in `RoleGroup` table
- Each group has a `permissions` JSON array (e.g., `["products:read", "products:write", "orders:read"]`)
- Initial role: **Owner** (full permissions) — the owner can create more roles and admin accounts
- Middleware checks `req.user.permissions` against route-required permissions

### Admin PIN System

Sensitive operations require a 4-6 digit admin PIN:

- **Loyalty point manual adjustments** — prevents unauthorized point grants
- **Return approvals / refunds** — approving or refunding a return (rejecting doesn't need the PIN)
- **Order edits** — changing or removing an item on an order
- **Changing a stock count** — adding, removing or recounting the pieces of a size and colour
- **Changing or removing a product, a variant (one size and colour) or a photo that exists** — together with a written reason, which goes in the audit log
- **Roles and admin accounts** — every change: creating, changing or deleting a role, and giving, changing or taking away an account's role
- **What an admin can hand out:** only permissions they hold themselves (`CANNOT_GRANT`), and they can only manage accounts and roles whose permissions they hold. You can't change your own account (`SELF_CHANGE`), and the store always keeps one active Owner (`LAST_OWNER`)
- PIN is hashed with **scrypt** (`salt:hash`, Node's built-in `crypto`, no extra package) in the `User.pin_hash` column. Set it with `npm run pin:set -w apps/api -- admin@example.com 1234`
- 5 wrong PINs lock that admin out for 15 minutes (kept in memory, per API process)
- Sent in request body, verified server-side before processing

---

## 9. Core Business Logic

### Order State Machine

```
   PENDING ──► CONFIRMED ──► PROCESSING ──► SHIPPED ──► DELIVERED ──► RETURNED
      │            │             │             │                    (automatic, when every
      └────────────┴─────────────┴─────────────┴──► CANCELLED        item is refunded)
                    (admin only; customer must contact store)
```

- Transitions live in `packages/shared/src/constants/order-status.ts` (`ORDER_TRANSITIONS`); the API enforces them and the admin UI uses `adminTransitions()` to show only valid actions.
- The API refuses any other move (`BAD_TRANSITION`), and only orders up to `SHIPPED` can be cancelled. Status changes, cancels and item edits lock the order row, so two at once can't both apply.
- `DELIVERED → RETURNED` is system-only: it happens when the last item's return is refunded. Admins never set it directly.

### Returns (per item)

Returning one item doesn't change the order's status. Each `Return` covers one order item (and a quantity of it) and has its own lifecycle:

```
   REQUESTED ──► APPROVED ──► REFUNDED
       │          (PIN)        (PIN)
       └───────► REJECTED
```

1. Customer contacts the store; an admin logs the return (`POST /api/admin/returns`) → `REQUESTED`
2. Admin approves (PIN) or rejects (no PIN)
3. Admin refunds (PIN, with `refundAmount`) → `REFUNDED`
4. If every item on the order is now fully refunded → order moves to `RETURNED`

Only `DELIVERED` orders accept returns. Transitions live in `constants/return-status.ts`.

### Cart Hold System

1. **Add to Cart** → Atomic stock reservation (`reserved_quantity += qty`)
2. The item gets a `hold_expires_at`, `cart_hold_minutes` from now (admin-configurable via `StoreConfig`). Changing its quantity restarts the time
3. **On expiry** → The reservation is released and `hold_expires_at` becomes null, in one SQL statement. The item stays in the cart; changing it holds the stock again. This happens when the cart is opened, when someone else needs the stock, or within a minute by a job inside the API. No Redis needed
4. **On checkout** → Items without a hold are reserved first (or reported as sold out), then reservations convert to actual stock decrement
5. **On item removal** → Immediate release of reservation

`inventory.reserved_quantity` must always equal the sum of the cart items holding that variant (those with `hold_expires_at` set). Only change it through `modules/cart/cart.holds.ts`, in the same transaction as the cart items.

### Guest-to-User Cart Merge

When a guest logs in or registers:

1. Find guest cart by `session_id`
2. Find or create user cart by `user_id`
3. For each guest cart item:
   - If variant exists in user cart → take higher quantity (or what's already held, if the rest is out of stock)
   - If not → move item to user cart
4. Delete guest cart
5. Holds carry over and restart; items without one stay without

---

## 10. Frontend Architecture

### Mock Data Layer

The frontend is built first using a mock data layer, controlled by a single environment variable:

```env
NEXT_PUBLIC_USE_MOCK=true   # Use mock data
NEXT_PUBLIC_USE_MOCK=false  # Use real API
```

**Pattern:**

```typescript
// src/lib/api.ts
import { mockProducts } from '@/mocks/products';

export async function getProducts() {
  if (process.env.NEXT_PUBLIC_USE_MOCK === 'true') {
    return mockProducts;
  }
  const res = await fetch(`${API_URL}/api/products`);
  return res.json();
}
```

### i18n & RTL

- **Library:** `next-intl` v4.3+
- **Locales:** `en`, `ar`
- **URL structure:** `/en/products`, `/ar/products`
- **RTL handling:** `dir` attribute on `<html>` tag, Tailwind `rtl:` variant
- **Default locale:** `ar` (requests to `/` redirect to `/ar` via `src/proxy.ts`)
- **Font:** IBM Plex Sans Arabic via `next/font` (Arabic + Latin subsets)
- **Translation files:** `src/messages/en.json`, `src/messages/ar.json`

### State Management

| Store | Library | Purpose |
|-------|---------|---------|
| Cart | Zustand + persist | A copy of the cart on the server (`/api/cart`), and a guest's session id. On mock data, the cart itself in `localStorage` |
| Auth | Zustand | User session, tokens |
| UI | Zustand | Modals, sidebar, locale |

### 3D Graphics

| Package | Purpose |
|---------|---------|
| `three` | Core 3D engine |
| `@react-three/fiber` | React declarative renderer |
| `@react-three/drei` | Helpers (OrbitControls, Environment, etc.) |

Used for:
- Hero section immersive animations
- Product 3D model viewer (`.glb` / `.gltf` assets)
- Page transition effects
- Interactive product showcases

---

## 11. Logger System

### Package: `@abaya/logger`

A shared Pino-based structured logging package used by both `apps/web` and `apps/api`.

### Factory API

```typescript
import { createLogger } from '@abaya/logger';

// level defaults to $LOG_LEVEL then 'info'; pretty defaults to NODE_ENV !== 'production'
const logger = createLogger('api', { level: 'info' });

logger.info({ orderId: '123' }, 'Order created');
logger.error({ err, userId: '456' }, 'Payment failed');
```

### Transports

| Environment | Transport | Format |
|-------------|-----------|--------|
| Development | `pino-pretty` (stdout) | Colorized human-readable |
| Production | JSON (stdout) | Structured JSON for log aggregation |

### Context Enrichment

Every log entry automatically includes:

- `service` — Which app/package emitted it
- `requestId` — Unique per-request ID (via `request-id` middleware)
- `userId` — Authenticated user ID (when available)
- `timestamp` — ISO-8601 timestamp
- `level` — `debug` / `info` / `warn` / `error` / `fatal`

`requestId` and `userId` come from an `AsyncLocalStorage` context opened by `httpLogger`, so any logger call made while handling a request (services, Prisma hooks, etc.) carries them without passing anything around. The auth middleware calls `setUserId(user.id)` once the user is known.

### Redaction

`authorization` / `cookie` headers and any `password`, `pin`, `otp`, `token`, `accessToken`, `refreshToken` or `secret` field (top level or one level deep, e.g. `body.password`) are replaced with `[REDACTED]`. Paths live in `src/redact.ts`; pino wildcards match a single level, so add deeper paths explicitly if needed.

### HTTP Request Logging

```typescript
import { httpLogger } from '@abaya/logger';

// In Express app setup, after the request-id middleware (its id is reused)
app.use(httpLogger(logger, { ignorePaths: ['/api/health'] }));
```

Logs one line per request: method, URL, status code, response time, content length. Level is `info` for 2xx/3xx, `warn` for 4xx, `error` for 5xx. Headers and bodies are not logged.

---

## 12. Deployment Architecture

```
┌───────────────┐     ┌──────────────────┐     ┌─────────────────┐
│    Vercel      │     │  Railway/Render   │     │    Supabase      │
│   (Next.js)   │────▶│  (Express API)    │────▶│  (Postgres +     │
│   apps/web     │     │  apps/api         │     │   Auth + Storage) │
│               │     │  + BullMQ Workers │     │                   │
└───────────────┘     └────────┬──────────┘     └──────────────────┘
                               │
                      ┌────────▼──────────┐
                      │  Upstash Redis    │
                      │  (Serverless)     │
                      └───────────────────┘
```

| Service | Host | Purpose |
|---------|------|---------|
| Next.js Frontend | Vercel | SSR/ISR, static assets, CDN |
| Express API | Railway or Render | REST API + BullMQ workers |
| PostgreSQL | Supabase | Primary database |
| Auth | Supabase Auth | Authentication provider |
| File Storage | Supabase Storage | Product images |
| Redis | Upstash | BullMQ queue backend, caching |
| Error Tracking | Sentry | Error + performance monitoring |
| CI/CD | GitHub Actions | Automated testing + deployment |
| SMS | Twilio | Phone OTP verification |

---

## 13. Development Phases

### Phase 1 — Foundation & Scaffolding (Week 1-2)

**Goal:** Monorepo setup, shared configs, dev environment ready.

- [x] Initialize monorepo with npm workspaces
- [x] Configure TypeScript (`tsconfig.base.json` + per-app configs)
- [x] Set up Tailwind CSS 4 with PostCSS
- [x] Configure `next-intl` with Arabic RTL + English
- [x] Build `packages/logger` (Pino factory, transports, HTTP middleware)
- [x] Build `packages/shared` (initial Zod schemas, types, enums)
- [x] Set up `packages/db` (Prisma schema, Supabase connection)
- [x] Configure ESLint, Prettier, Husky, lint-staged
- [x] `docker-compose.yml` for local Redis
- [x] Root `.env.example` with all variables documented

### Phase 2 — Frontend Shell & UI (Week 3-5)

**Goal:** Complete UI with mock data — the store looks and feels finished.

- [x] Design system: base UI components (Button, Input, Modal, Card, etc.)
- [x] Layout components (Header, Footer, MobileNav, LocaleSwitcher)
- [x] Mock data layer (`NEXT_PUBLIC_USE_MOCK=true`)
- [x] Home page with Three.js hero animation
- [x] Product listing page with filters and search
- [ ] Product detail page with variant selector + 3D viewer (the variant selector and photo gallery are built; there is no 3D viewer)
- [ ] Category pages with tree navigation (the category tree is a filter on the products page; there are no separate category pages)
- [x] Cart drawer + cart page
- [x] Checkout flow (address form, shipping selection, COD confirmation)
- [x] Auth pages (login, register, password reset). Social login buttons are in Future Phases
- [x] Customer account pages (profile, orders, addresses, loyalty)
- [x] Admin dashboard shell + all admin pages
- [ ] Responsive design + RTL verification

### Phase 3 — Backend API (Week 6-8)

**Goal:** Complete REST API, database ready, all business logic implemented.

- [x] Express.js 5 app setup with middleware stack
- [x] Prisma schema finalization + first migration
- [x] Seed script with sample data
- [ ] Implement all API modules:
  - [x] Products, Categories: public read
  - [x] Products, Categories: admin CRUD
  - [x] Product image upload (Supabase Storage)
  - [x] Bundles (CRUD + public read)
  - [x] Cart (add/update/remove + stock hold + guest merge)
  - [x] Auth: register, login, refresh, logout, RBAC middleware
  - [x] Auth: password reset
  - [x] Checkout (order creation, stock conversion, COD)
  - [x] Orders (listing, detail, status updates)
  - [x] Inventory (stock management)
  - [x] Shipping zones (public read)
  - [x] Loyalty (card, points, admin adjust with PIN)
  - [x] Returns (request, approve with PIN, refund)
  - [x] Audit log (write + read)
  - [x] Admin dashboard (stats queries)
  - [x] Roles + settings
- [x] Cart-hold expiry job

### Phase 4 — Integration (Week 9-10)

**Goal:** Connect frontend to real API, replace mocks.

- [x] Switch `NEXT_PUBLIC_USE_MOCK=false`
- [x] Wire all API calls in frontend
- [x] Supabase Storage integration (product images)
- [x] Guest-to-user cart merge flow
- [x] Real-time stock validation on checkout
- [x] Admin PIN verification flow
- [x] End-to-end order flow testing (December 28, 2026, against the development Supabase project: see the changelog)

### Phase 5 — Testing & QA (Week 11-12)

**Goal:** Comprehensive testing, edge cases covered.

- [ ] Unit tests (Vitest): services, validators, state machine
- [x] Integration tests: API endpoint flows (`apps/api/integration`, 39 tests against a real Postgres)
- [x] E2E tests (Playwright): checkout flow, admin operations, edge cases (`apps/web/e2e`)
- [x] RTL/i18n verification (Arabic pages are RTL and fit the screen; both languages have the same messages and placeholders; Arabic checkout works)
- [x] Performance testing (Lighthouse, Core Web Vitals): measured, see the changelog; mobile tuning is open
- [x] Security audit (auth, PIN, rate limiting, SQL injection): first pass done, see the changelog
- [ ] Cross-browser testing (Chrome desktop and phone size done; Edge, Firefox and WebKit are set up in the config but need their browsers downloaded)

### Phase 6 — Deployment & Launch (Week 13-14)

**Goal:** Production deployment of the first launch: email and password sign-in, cash on delivery, no background jobs.

- [ ] GitHub Actions CI/CD pipelines configured (CI written in `.github/workflows/ci.yml`: lint, format, types, unit tests, build, integration on Postgres 16, Chrome browser tests; not yet seen running on GitHub; deployment steps wait for Vercel and the API host)
- [ ] Deploy Next.js to Vercel (production)
- [ ] Deploy Express API to Railway or Render
- [ ] Supabase project promotion (staging → production)
- [ ] Domain + SSL setup
- [ ] Final smoke tests in production
- [ ] Launch

### Future Phases

Moved out of the first launch, which ships with email and password sign-in and cash on delivery:

- **Phone OTP sign-in** (Twilio via Supabase Auth)
- **Google and Apple sign-in**, with the social login buttons on the sign-in pages
- **Background jobs (BullMQ workers)** for order processing and notifications, and the Upstash Redis instance they need
- **Order notifications** (confirmation by email or SMS)
- **Error monitoring (Sentry)**: project, alerts and the API and web integrations
- **Bundles in the cart**: applying the set price at checkout (the shop shows bundles, but each piece is still charged on its own)
- **Whish Money payment integration**
- **VAT / tax support**
- **ERP and analytics integrations**
- **Additional third-party integrations as needed**

---

## 14. Environment Variables

One `.env` at the repo root serves every workspace. Copy `.env.example` to `.env` and fill it in; `.env` is gitignored, `.env.example` is committed and must only hold placeholders.

| Reader | How it loads the file |
|--------|-----------------------|
| `apps/api` | Node's `--env-file-if-exists=../../.env` |
| `packages/db` (Prisma CLI) | `prisma.config.ts` |
| `apps/web` | `next.config.ts`, which takes only `NEXT_PUBLIC_*` and `SENTRY_AUTH_TOKEN` so API secrets never enter the web app |

Variables already set in the environment win over the file. In production there is no `.env`: set each app's variables in its host's dashboard (Vercel for web, Railway/Render for the API).

```env
# One env file for the whole repo. Copy to .env (same folder) and fill in.
# The API needs DATABASE_URL, SUPABASE_URL and SUPABASE_SECRET_KEY to start. Other blank values are treated as unset.
# In production, set these in the host's dashboard instead (Vercel, Railway/Render).

# ───────────── Web (PUBLIC: NEXT_PUBLIC_* values are visible in the browser) ─────────────
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:4000
NEXT_PUBLIC_USE_MOCK=true
NEXT_PUBLIC_DEFAULT_LOCALE=ar
# https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_URL=
# sb_publishable_...
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
NEXT_PUBLIC_SENTRY_DSN=
# Build-time only (source map upload), not public
SENTRY_AUTH_TOKEN=

# ───────────── Database (API + Prisma CLI) ─────────────
# Pooled connection, port 6543, used at runtime:
#   postgresql://postgres.xxxx:password@<region>.pooler.supabase.com:6543/postgres
DATABASE_URL=
# Same but port 5432, used for migrations
DIRECT_URL=

# ───────────── API (SECRET: never prefix these with NEXT_PUBLIC_) ─────────────
PORT=4000
LOG_LEVEL=debug
# Comma-separated origins
CORS_ORIGIN=http://localhost:3000

# Same URL as NEXT_PUBLIC_SUPABASE_URL
SUPABASE_URL=
SUPABASE_SECRET_KEY=

# local: redis://localhost:6379 (docker compose up -d redis)
# prod:  rediss://default:xxxx@xxxx.upstash.io:6379
REDIS_URL=

# Twilio (phone OTP)
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=

SENTRY_DSN=
```

---

## 15. Scripts & Commands

### Development

```bash
# Install all dependencies
npm install

# Start web + api together (concurrently, prefixed output)
npm run dev

# Start frontend only
npm run dev:web

# Start backend only
npm run dev:api

# Start local Redis (for BullMQ)
docker compose up -d redis
```

### Database

```bash
# Run Prisma migrations
npm run db:migrate

# Seed database with sample data
npm run db:seed

# Open Prisma Studio (visual DB browser)
npm run db:studio

# Create the Supabase bucket for product photos (once per project)
npm run storage:setup

# Give a Supabase user the Owner role
npm run db:make-owner -- you@example.com

# Generate Prisma client after schema changes (also runs on npm install)
npm run db:generate

# Apply migrations in production / CI (no prompts, no schema changes)
npm run db:deploy
```

Local Postgres without Docker: `npx prisma dev` (run inside `packages/db`) starts a throwaway Prisma Postgres server.

### Testing

```bash
# Run all unit/integration tests
npm test

# Run tests in watch mode
npx vitest

# Run E2E tests
npm run test:e2e

# Run E2E with UI
npx playwright test --ui
```

### Code Quality

```bash
# Lint all files
npm run lint

# Format all files
npm run format

# Type-check every workspace
npm run typecheck

# Everything CI runs: typecheck + lint + format check + tests
npm run check
```

A Husky `pre-commit` hook runs lint-staged (ESLint `--fix` + Prettier on staged files). It activates once the repo is a git repository (`npm install` runs `husky` via the `prepare` script).

### Build & Deploy

```bash
# Build all packages and apps
npm run build

# Build frontend only
npm run build:web

# Build backend only
npm run build:api
```

---

## 16. Testing Strategy

| Layer | Tool | Scope | Run with |
|-------|------|-------|----------|
| Unit and route tests | Vitest | Validators, mappers, stores, and every API route with its services mocked (who may call it, what it accepts and passes on) | `npm test` |
| Integration | Vitest + a real Postgres | The rules that must never break: stock is never sold twice (also when requests race), one order per cart, exactly-once restock and refund, PIN and reason on changes, the last owner and the last delivery zone, one default address | `TEST_DATABASE_URL=… npm run test:integration` |
| Browser (E2E) | Playwright | Buying as a guest, the cart, form checks, Arabic and right-to-left, admin screens (the colour and size grid, PIN and reason dialogs), accessibility (axe), security headers | `npm run test:e2e` |

**Integration tests** live in `apps/api/integration/`. They empty the database's tables, so they need a throwaway database, and refuse to run unless its name contains `test` (and never against Supabase). Without `TEST_DATABASE_URL` they skip. Start Postgres however you like (Docker, a local install, `embedded-postgres`), run `npx prisma migrate deploy` in `packages/db` with `DATABASE_URL` and `DIRECT_URL` set to it, then run the command above.

**Browser tests** live in `apps/web/e2e/`. They build the shop with its demo data into `.next-e2e` (so a running dev server isn't disturbed) and serve it on port 3200; no API, database or Supabase is needed. They run on the installed Chrome, desktop and phone size. `E2E_BROWSERS=all` adds Edge, Firefox and WebKit (run `npx playwright install firefox webkit` first; meant for CI). All the words come from the app's own message files. Every test fails if the page logs a console error.

### Priority Test Areas

1. **Checkout flow** — Cart → address → shipping → payment → order confirmation
2. **Stock reservation** — Concurrent add-to-cart race conditions
3. **Cart hold expiry** — Timer-based automatic release
4. **Order state transitions** — Valid and invalid transitions
5. **Guest-to-user cart merge** — Deduplication and quantity resolution
6. **Admin PIN operations** — Loyalty adjustments, return processing
7. **Auth flows** — Registration, login, social, OTP, token refresh
8. **RBAC** — Permission-based route access
9. **i18n/RTL** — Arabic layout, text directionality
10. **Edge cases** — Empty cart checkout, out-of-stock, expired holds

---

## 17. CI/CD Pipeline

### GitHub Actions Workflow

```yaml
# .github/workflows/ci.yml
name: CI

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  lint-and-typecheck:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      - run: npm ci
      - run: npm run lint
      - run: npx tsc --noEmit

  test:
    runs-on: ubuntu-latest
    needs: lint-and-typecheck
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      - run: npm ci
      - run: npm test

  e2e:
    runs-on: ubuntu-latest
    needs: test
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      - run: npm ci
      - run: npx playwright install --with-deps
      - run: npm run test:e2e
```

### Deployment Triggers

| Branch | Action |
|--------|--------|
| `main` | Deploy to production (Vercel + Railway) |
| `develop` | Deploy to staging |
| Pull Request | Run CI only (lint + test) |

---

## Appendix A — Module Pattern (Express)

Every backend module follows the SOLID-inspired pattern:

```
router → controller → service → validator
```

| Layer | Responsibility |
|-------|---------------|
| **Router** | Route definitions, middleware binding |
| **Controller** | HTTP concerns — parse request, format response |
| **Service** | Business logic — pure functions, database calls |
| **Validator** | Zod schemas for request body/params/query |

---

## Appendix B — Key Design Patterns

| Pattern | Where | Purpose |
|---------|-------|---------|
| Atomic SQL update | Inventory reservation | Prevent race conditions |
| State machine | Order status | Enforce valid transitions |
| Expiry time in the database + timer | Cart hold expiry | Automatic stock release |
| Mock data layer | Frontend dev | Build UI without backend |
| Singleton | Prisma client, Logger | One instance per process |
| Factory | Logger (`createLogger`) | Per-service log instances |
| Middleware chain | Express | Auth → RBAC → Validate → Handler (services write the audit entry) |
| Snapshot pattern | OrderItem.product_snapshot | Preserve product state at order time |

---

## Appendix C — API Conventions

| Concern | Convention |
|---------|-----------|
| Base path | All routes under `/api` (health check: `GET /api/health`) |
| Success response | `{ "data": ... }` |
| Paginated lists | `{ "data": [...], "meta": { page, pageSize, total, totalPages } }`: the list itself is `data`, and is not wrapped in another `{ data }` (`Paginated<T>` in `@abaya/shared`) |
| Error response | `{ "error": { "code", "message", "details?", "requestId" } }` |
| Throwing errors | `throw HttpError.notFound()` / `badRequest()` / `conflict()` etc. from `src/lib/http-error.ts` — the global error handler shapes the response |
| PATCH bodies | Build the schema with `patchOf(createSchema)`, never `.partial()`: Zod keeps defaults, so fields left out would be reset |
| Duplicates | A unique value already in use → 409 with `details.fields`. Register new constraints in `lib/prisma-error.ts` |
| Audit | Every admin change calls `recordAudit(tx, actor, …)` inside its transaction, with only the changed fields in `before`/`after` |
| Validation | `validate({ body, params, query })` middleware; parsed values on `req.validated` (Express 5 makes `req.query` read-only) |
| Request ID | `X-Request-Id` header accepted from upstream or generated; echoed on every response |
| Rate limits | 300 req / 15 min on `/api`; `authLimiter` (10 req / 15 min) for register and OTP; `loginLimiter` allows 10 failed logins / 15 min; `checkoutLimiter` (20 req / 15 min). All per IP |
| Env loading | Node's `--env-file-if-exists=../../.env` (no dotenv); validated by Zod at startup, process exits on invalid config |

---

## Appendix D — Shared Package Conventions

| Concern | Convention |
|---------|-----------|
| JSON field names | camelCase in the API (`nameEn`, `basePrice`); Prisma maps them to the snake_case columns in §6 with `@map` |
| Money | Integers in the currency's minor unit (USD cents), never floats. `CURRENCIES = ['USD']` for now; each order stores its `currency` so multi-currency can be added later |
| Dates | ISO-8601 strings over JSON |
| Enums | `export const ORDER_STATUSES = [...] as const` + `type OrderStatus`; schemas use `z.enum(ORDER_STATUSES)` |
| Types | Output types `z.infer<>` (what the API returns); input types `z.input<>` (what clients send, before defaults) |
| Phone numbers | Lebanese mobiles only, normalised to E.164 (`+961…`) by `lebanesePhoneSchema` |
| Emails | Trimmed and lower-cased before format check (`emailSchema`) |
| Imports | Extensionless relative imports; all workspaces use `moduleResolution: "Bundler"` |

---

## Changelog

### Bundles — December 27, 2026

| Change | Reason |
|--------|--------|
| Added `modules/bundle/` (public read, admin CRUD), `bundle.schema.ts` and `bundlePricing()` in `@abaya/shared`, replacing unused bundle stubs in `product.schema.ts` | The roadmap's last API module without code. Prices come from one function, so the API, the mocks and the pages agree |
| The shop shows bundles on `/bundles` and `/bundles/:slug`; each piece links to its product page. **The cart is unchanged**: the set price is shown, but checkout charges each piece's own price, and the bundle page says so | Decided to show bundles first. Applying the discount in the cart is a separate piece of work (one line per bundle, or a discount on the products) |
| A bundle shows when it and every product in it are on. A fixed discount must stay under what the pieces cost together, and the shown discount is held to the subtotal if a price later drops | A bundle can't be free or go negative, whatever happens to prices |
| Admin page `/admin/bundles` (add, change, switch off, delete; a product can be chosen once) and a "Bundles" link in the footer and mobile menu, shown only when there are bundles | The header's links were left alone: its width was being adjusted |
| Bundles need no PIN, unlike products and stock | They don't affect what a customer is charged yet. Add the PIN and reason when the cart applies the discount |
| 72 new tests: pricing and input rules (shared), the discount and replace-all rules against a fake database, routes and permissions, mocks | The service's rules run in one transaction, so they are tested against a stand-in rather than a real database. The public list query was run once against the real schema (no bundles exist there yet); the admin writes were not |

### Phase 5: testing and QA, first pass — December 28, 2026

| What | Result |
|------|--------|
| Browser tests (Playwright, 69 tests × desktop and phone size): guest purchase, validation, stock limits, cart, Arabic/RTL, admin product grid, PIN and reason dialogs, stock PIN | Pass |
| Accessibility scan (axe, WCAG 2.1 A and AA) of the shop, cart, checkout, sign-in, password reset and all main admin screens, in English and Arabic | Pass, after the fixes below |
| Integration tests against a real Postgres (39): stock races, one order per cart, restock and refund exactly once, PIN and reason, last owner, last zone, addresses, cart merge | Pass; a deliberate break of the last-zone rule was caught by exactly the tests that should |
| Security header tests (CSP, nosniff, no framing, no powered-by), private pages `noindex`, no keys or server errors in pages or scripts | Pass |
| A test that every admin route requires a permission (`requirePermission` is tagged so it can be read), that changes need a write permission, that production errors hide internals, and that extra request fields never reach the services | Pass |
| Dependency audit | 3 "high" findings, all `mysql2` through Prisma's tooling: they affect MySQL in a certain mode; this project uses Postgres. No fix exists |
| Secrets in the git history (the repository is public) | None |
| Lighthouse, production build: accessibility 100, SEO 100, best practices 96, desktop performance 99 | Mobile performance is 73 (home) and 81 (product): the largest content takes about 5 s on a simulated mid-range phone. The main thread is busy for about 2.8 s (the 3D fabric backdrop is the likely cause), a 223 KB script chunk is more than half unused, and the hero photo takes about 3.5 s to download. Open |
| **Fixed because of these tests** | The empty cart and "no access" titles were not headings, and the empty checkout page had no heading at all (`EmptyState` and `EmptyCart` now use real headings). Between 1024 and 1279 px wide there was no way to search (the menu button had gone and the search box only appeared at 1280 px). The Arabic cart button's spoken name had no digit while the badge shows one (WCAG "label in name") |
| **Open** | A stolen refresh token would go unnoticed (see the real-Supabase entry). Edge, Firefox and WebKit are set up but not run here (slow download). The PIN lockout counts wrong tries in memory per process, so with several API servers it is per server. Admin pages carry two `robots` tags (both `noindex`) |

### End-to-end run against real Supabase — December 28, 2026

| What was checked | Result |
|------------------|--------|
| Sign-in, a wrong password, a changed token, refreshing a session, signing out, a switched-off account, with real Supabase Auth and its signing keys | All as designed |
| An admin creates a category and a product with a different stock per colour and size, uploads a photo (real Storage, stored as WebP and publicly readable), edits it with a PIN and reason (refused without them or with a wrong PIN), and deletes it (the photo file goes too) | All as designed |
| Guest and customer carts hold stock; both check out with cash on delivery; the same cart can't be ordered twice; the last piece can't be sold twice | All as designed |
| An admin changes an order's quantity (PIN), moves it through each status (a skipped step is refused, a shipped order can't be edited), delivers it; the customer earns points once, a guest earns none | All as designed |
| A return is logged, approved and refunded (PIN): the piece goes back on the shelf and the order becomes RETURNED. A cancelled order puts its pieces back. Stock counts need the PIN | All as designed |
| The audit log recorded all 22 changes, with the reason and never the PIN | As designed |
| The run made only its own records (two temporary Supabase users, a category, a product, orders and a photo) and removed them. Row counts of every table, the Supabase user count, the stock and settings of the existing products and the next order number (10001) were identical before and after | Verified twice, the second time with a separate read of the project |
| **Findings** | Supabase accepted a used refresh token again after 16 seconds, so a stolen refresh token would not be noticed: in the Supabase dashboard, check Authentication → Sessions (refresh token reuse detection and its interval). A deleted photo can stay visible at its old link for up to an hour, because Storage serves public files through a cache |
| Not covered | Emails (sign-up confirmation, password reset: they would send real mail), phone codes, Google and Apple sign-in |

### Storefront cart on the server — December 28, 2026

| Change | Reason |
|--------|--------|
| The cart store (`stores/cartStore.ts`) mirrors `/api/cart` instead of keeping the cart in `localStorage`; on mock data it works as before. Guests keep only the session id the server gave them | Stock is held for the time the cart is open, and the cart follows the customer from device to device |
| Cart changes run one at a time, in order (`lib/cart.ts` makes the calls) | Two quick taps, without a session yet, would make two carts |
| Signing in merges the guest cart into the customer's (`POST /api/cart/merge`); signing out empties the screen and leaves their cart on the server | Nothing a guest added is lost by signing in |
| The cart loads on every page, and again when the tab comes back (`CartSync`) | Holds run out while a tab sits open; the API lets go of them when the cart is read |
| A line whose hold ended and that has too few pieces left shows "Only N left"; the product page says when there aren't enough to add | The API refuses these at checkout; the customer should know before then |
| Checkout orders what is in the server cart: guests send their session id, customers nothing. If stock or the price changed, the cart is reloaded and the customer is told | Replaces `syncGuestCart` and `syncServerCart`, which copied the browser cart to the server just before ordering |

### PIN and reason for changing products — December 28, 2026

| Change | Reason |
|--------|--------|
| `PATCH`/`DELETE` on a product, a variant or a photo need `pin` and `reason` (`changeGuardSchema`); the reason is written to the audit entry's `after.reason` | Changes to what is already for sale should be traceable to a person and a reason, and not be made from a left-open session |
| Adding (a new product, a variant, a photo) is unchanged | Only changes and removals can damage what exists |
| `PATCH /api/admin/inventory/:variantId` needs `pin` (the existing optional `reason` stays optional) | Stock counts decide what can be sold, so changing one is as sensitive as changing the product |
| The admin screens ask in one dialog (`useGuardedChange`): PIN and reason together; a wrong PIN stays in the dialog | |

### New product: stock per colour and size — December 27, 2026

| Change | Reason |
|--------|--------|
| The admin "new product" form shows a grid with one box per colour and size; a box left empty means that combination isn't made | One shared "stock each" number meant a product couldn't start with 100 pieces of red in 56 and 50 of yellow in 55 |
| Colours and sizes can be typed in, on top of the lists the form knows (sizes were limited to 52-58 and "One size") | Real products have other sizes, such as 55, and other colours |
| Red and Yellow are known colours, with Arabic names and swatches | They had a neutral swatch and no Arabic name |
| The pure logic is in `lib/variant-grid.ts`, tested in `__tests__/variant-grid.test.ts` | |

### Web-to-API integration, first pass — December 27, 2026

| Change | Reason |
|--------|--------|
| `GET /api/account/orders`, `GET /api/admin/orders` and `GET /api/admin/audit-log` now answer `{ data: [...], meta }` | They were wrapped a second time (`{ data: { data, meta } }`), so the web, which reads `Paginated<T>` like it does for the catalogue, got an object where it expected a list |
| Placing an order as a signed-in customer first sets the server cart to the browser's lines (`syncServerCart` in `lib/account.ts`) | The API orders what is in the server cart, which the browser never filled; without this every signed-in checkout failed with an empty cart. Lines are set, not added, because adding raises the quantity of an existing line |
| The admin manual-order form gets its shipping zones from `getShippingZones()` | It always read the demo zones, whose ids don't exist in the real database |
| Checked every call in `lib/api.ts`, `lib/account.ts` and `lib/admin.ts` against the real API with the shared schemas | Switching `NEXT_PUBLIC_USE_MOCK` off shouldn't be the first time the two meet |

### Roles and admin accounts — December 23, 2026

| Change | Reason |
|--------|--------|
| Added `modules/role/` and `modules/staff/` (`/api/admin/roles`, `/api/admin/users`) and `staff.schema.ts` | The only way to make an admin was the `db:make-owner` command; now an Owner can create roles and give them out |
| Admins can only grant or manage permissions they hold | Otherwise anyone who may edit roles could give themselves, or a friend, everything |
| The store keeps one active Owner (checked under a lock); you can't change your own account; the Owner role is fixed | A mistake or a stolen session can't lock everyone out, or remove the one role that can fix things |
| Every change needs the admin's PIN and is audited | These are the most sensitive actions in the API |

### Shipping zones, settings and audit log — December 23, 2026

| Change | Reason |
|--------|--------|
| Added `modules/shipping/shipping.admin.*`, `modules/settings/`, `modules/audit/` and their shared schemas | The store couldn't change delivery fees, cart hold time or points earning, or read what admins did, without the database |
| `updateShippingZoneSchema` now includes `isActive` and `sortOrder` | A zone can be switched off without deleting it |
| The last active zone can't be switched off or deleted; switching is done under a lock | Checkout needs somewhere to deliver to, and two admins switching off "the other one" at once would leave none |
| Zones that orders used can't be deleted | The orders keep pointing at them |

### Address and profile routes — December 23, 2026

| Change | Reason |
|--------|--------|
| Added `PATCH /api/account/profile` and `GET`/`POST`/`PATCH`/`DELETE /api/account/addresses` | The account pages saved to the browser only |
| Changes to one customer's addresses lock that customer's row | Two requests at once can't leave two defaults, or none |
| At most 20 addresses per customer | A signed-in account can't fill the table |
| Added `PUT /api/admin/pin` (`modules/admin/pin.*`) | The admin security page called it, but the API had no such route. The PIN is stored hashed and never written to the audit log |

### Password reset — December 23, 2026

| Change | Reason |
|--------|--------|
| Added `POST /api/auth/forgot-password` and `/reset-password`, and the `/auth/forgot-password` and `/auth/reset-password` pages | Customers who forget their password can get back in |
| The reset step uses the emailed `token_hash` (`verifyOtp`), not the session Supabase's default link puts in the address | Only the real email carries the code, so a stolen ordinary access token can't be used to set a password; needs the email template change in §8 |
| A reset ends every session of the account | Whoever else was signed in (a stolen device, say) is signed out |
| The API now reads `NEXT_PUBLIC_APP_URL` | To build the link in the email |

### Order editing — December 22, 2026

| Change | Reason |
|--------|--------|
| Added `POST /api/admin/orders`, and `PATCH`/`DELETE /api/admin/orders/:id/items/:itemId` (`order.edit.service.ts`) | Orders entered by the store, and corrections before an order is prepared |
| Status changes now follow `ORDER_TRANSITIONS`; cancelling is refused once an order is delivered or returned | Before this, any status could be set, so a delivered order could go back to pending and be edited, and cancelling a delivered order restocked it and kept its points |
| Status changes, cancels and item edits lock the order row and read the order inside the transaction | A cancel racing an item delete restocked the item twice |
| Stock held by carts whose time is up is freed before editing or entering an order takes stock | Same reason as checkout: it isn't really taken |

### Returns API — December 22, 2026

| Change | Reason |
|--------|--------|
| Added `modules/returns/` (list, log, approve/reject/refund) | Per-item returns with PIN-protected approval and refund |
| Logging a return locks the order item row; a status change only applies if the return is still in the status it was read in | Two returns logged at once can't exceed what was bought, and a double-clicked refund restocks once |
| A refund doesn't take back loyalty points earned on that order | Not decided yet; points are only added on delivery |

### Loyalty API — December 22, 2026

| Change | Reason |
|--------|--------|
| Added `modules/loyalty/` and `modules/customer/`; `lib/pin.ts`, `scripts/set-pin.ts` | Loyalty card, manual adjustments, and the customer list the admin screens use |
| Points are earned when an order becomes `DELIVERED`: `loyalty_points_per_usd` for every whole USD of items (shipping excluded), once per order, in the same transaction as the status change. Guest orders earn nothing | Points only for completed sales; no double credit if the status is set twice |
| Manual adjustments check the balance in the same statement that changes it | Two removals at once can't take the balance below zero |
| PIN hashing: bcrypt → scrypt; `bcryptjs` is not used | Built into Node, so no dependency; the PIN is only 4-6 digits, so the lockout is what protects it |
| `/api/admin/loyalty/:cardId/adjust` → `/:userId/adjust` | The card is created on demand, so the customer id is what the admin screens have |

### Orders API — December 22, 2026

| Change | Reason |
|--------|--------|
| Added `modules/order/` (customer, admin and dashboard routes) | Order history, status changes, cancellation and the admin dashboard |
| `AdminOrder` (order + email, cancel reason, status history) and `Dashboard` shared types | Admin screens need more than the customer's view |
| Cancelling restocks every line with a variant, inside the same transaction as the status change and audit entry | Stock must never be lost or doubled; a second cancel returns `ORDER_NOT_CANCELLABLE` |
| Same-status updates return `NO_CHANGE` (409) | Avoids empty history entries |

### 1.1.0 — December 16, 2026

| Change | Reason |
|--------|--------|
| `zod` `^3.25.0` → `^4.6.6` | Zod < 4.6.6 has a high-severity memory-exhaustion advisory ([GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5)); the API validates untrusted input with Zod |
| `apps/web/src/middleware.ts` → `src/proxy.ts` | Next.js 16 renamed middleware to proxy |
| Removed `tailwind.config.ts` | Tailwind 4 is configured in CSS via `@theme` in `globals.css` |
| `.eslintrc.js` → `eslint.config.js` | ESLint 9 uses flat config |
| Removed `nodemon` | `tsx watch` covers auto-restart |
| One root `.env` / `.env.example` for all workspaces; `NEXT_PUBLIC_SUPABASE_ANON_KEY` → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Single place to edit; Supabase's newer key naming |
| Added `apps/web/src/i18n/` | next-intl 4 routing, request config and navigation helpers |
| Added `apps/api/src/lib/http-error.ts`, `modules/health/` | Shared error type; health check for Railway/Render |
| `@abaya/*` packages ship TS source; `apps/api` builds with tsup | No package build step; pino must stay external (its transports run in worker threads) |
| `packages/logger` gained `logger.ts`, `http.ts`, `redact.ts` | Split the factory, HTTP middleware and redaction rules out of `index.ts` |
| `vitest` `^3.2.0` → `^5.1.2` | Vitest ≤ 4.1.10 has moderate advisories (GHSA-82fw-gwwq-j7x9, GHSA-qxg6-89mg-rqv8) |
| All workspaces use `moduleResolution: "Bundler"` with extensionless imports | Turbopack doesn't map `.js` imports to `.ts` sources in workspace packages; the API is bundled by tsup so it no longer needs NodeNext |
| Added `images` to products (`{ url, altEn, altAr }[]`) | §6 has no image field; product photos live in Supabase Storage |
| Added `orderNumber` and `subtotal` to orders | Human-facing order reference; subtotal shown separately from shipping |
| Root `typecheck` script; root `"type": "module"` | Type-check every workspace in one command; config files are ESM |
| ESLint 9 flat config (`typescript-eslint` type-checked + `eslint-config-next` scoped to `apps/web`), Prettier + Tailwind class sorting, Husky + lint-staged, `.editorconfig`, `.vscode/` | Phase 1 tooling; `no-console` in api/packages (use `@abaya/logger`) |
| Root `dev` uses `concurrently` | `npm run dev --workspaces` ran apps one after another, so the API never started |
| Typed next-intl messages (`src/i18n/global.d.ts`) + `resolveLocale()` | Translation keys and locales are type-checked |
| Order statuses: removed `RETURN_REQUESTED`, `RETURN_APPROVED`, `REFUNDED`; added `RETURNED` | Returns are per item; the order only becomes `RETURNED` when every item is refunded |
| `Return.quantity`; return lifecycle with `REJECTED` | Partial returns of a line item; returns can be declined |
| Added `ProductImage` model | Ordered photos, optionally tied to a variant (colour) |
| Added `Order.currency`; `StoreConfig.loyalty_points_per_lbp` → `loyalty_points_per_usd` | Store prices in USD now; ready for multi-currency later |
| Postgres tables/columns snake_case (`"Inventory"` → `"inventory"`) | Postgres convention; Prisma maps to camelCase |
| Prisma 7 setup: `prisma.config.ts`, `prisma-client` generator, `@prisma/adapter-pg` | Prisma 7 requires a config file and driver adapter; URL no longer lives in `schema.prisma` |
| Added `Order.orderNumber`/`discountTotal`/`shippingZoneId`/`guestEmail`/`cancelReason`, `OrderStatusEvent`, `Payment.currency`, `RoleGroup.isSystem`, `User.preferredLocale`/`isActive`, `ShippingZone.isActive`/`sortOrder`, `Bundle.isActive`, `AuditLog.userAgent`/`requestId` | Needed by the API routes and admin screens in §7 and §10 |
| `RoleGroup.permissions` is `text[]` instead of JSON | Typed list of permission strings |
| Address region and shipping-zone regions use `LEBANON_REGIONS` (8 governorates) | An address can't miss every shipping zone through a spelling difference |
| Cart holds expire through `hold_expires_at` and a timer in the API instead of BullMQ | The database already knows when each hold ends; no Redis to run, and a missed job can't leave stock held |
| Items stay in the cart when their hold ends (`hold_expires_at` is nullable) | A returning customer keeps their cart; only the stock is released |
| Guest carts use an `X-Cart-Session` header, not a cookie | Cookies are blocked in Safari when the store and API are on different domains |
| Audit entries are written by services, not by middleware | Entry and change share one transaction, and the service knows the old values |
| Removed `jsonwebtoken`, `JWT_SECRET`, `JWT_EXPIRES_IN`; added `jose` | Supabase issues the tokens; the API only verifies them with its public keys |
| Maximum password length 128 → 72 | Limit of bcrypt, which Supabase Auth uses |
| `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_SECRET_KEY` are required by the API; test values come from `vitest.config.ts` | The catalog reads from the database and auth uses Supabase |
| API env: blank values (`KEY=`) count as unset; `.env.example` uses blanks for unset services | The example can be copied to `.env` as-is (placeholders like `JWT_SECRET=your-jwt-secret` failed validation) |
| Root `overrides`: `@prisma/config` → `effect@3.22.6` | Prisma 7.10 pins `effect@3.20.0` (high-severity ReDoS, GHSA-7589-6fvf-x4pw). `npm ls` reports it as "invalid"; that's expected for an override of an exact pin. Remove when Prisma updates its pin |
| Added `checkoutLimiter` (20 req / 15 min) | Checkout is expensive (transaction + stock lock); tighter than the global limiter |
| `checkoutSchema` gained optional `expectedTotal` and `contact` fields | Let the client detect price changes before submit; override profile phone/name without editing the profile |
| `guestCheckoutSchema` requires `contact.fullName` and `contact.phone` | Guests have no profile to fall back on |
| `Order.orderNumber` is a plain integer (e.g. `10234`), not prefixed | Simpler for phone/WhatsApp communication |
| Added `takeStock(tx, variantId, units, isHeld)` to `cart.holds.ts` | Atomic stock decrement at checkout; respects held vs. unheld distinction |
| Shipping zones: public `GET /api/shipping-zones` | The checkout form needs zones and fees before submitting |

---

> **End of Documentation**
>
> This document serves as the single source of truth for the 3abaya e-commerce platform.
> Update it as the project evolves.
