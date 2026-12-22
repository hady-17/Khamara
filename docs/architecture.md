# Architecture

## The pieces

```
apps/web        Next.js 16 storefront and admin dashboard (React 19, Tailwind 4, next-intl)
apps/api        Express 5 API (Zod validation, Prisma, Supabase Auth and Storage)
packages/shared Zod schemas, types, constants and permission rules used by both apps
packages/db     Prisma schema, migrations, generated client, seed and make-owner scripts
packages/logger Structured logging (pino-style) used by the API
packages/queue  Background jobs. Not built yet.
```

It is an npm workspaces monorepo. `@abaya/shared` ships TypeScript source; Next compiles it
(`transpilePackages`) and the API imports it directly.

## How a request travels

```
Browser ── lib/api.ts / lib/account.ts / lib/admin.ts ──► Express  /api/...
                                                           │ requestId, logger, helmet, cors, json
                                                           │ rate limiter
                                                           │ authenticate  (Supabase JWT → user row)
                                                           │ requirePermission('orders:write')
                                                           │ validate()    (Zod from @abaya/shared)
                                                           ▼
                                                    controller → service → Prisma → Postgres
```

- The **same Zod schema** validates the form in the browser and the request body on the server.
- Every success response is `{ "data": ... }`; lists add `meta`. Every error is
  `{ "error": { code, message, details?, requestId } }`.
- The web app never talks to Supabase for data. It uses Supabase only through the API for
  sign-in; product photos are public files in Supabase Storage.

## Rules that hold everywhere

**Money** is an integer in the currency's minor unit (USD cents), never a float. `formatMoney`
in `apps/web/src/lib/formatters.ts` converts for display. Orders store the currency and
copy prices at checkout, so later price changes never rewrite history.

**Snapshots.** An order item keeps a `productSnapshot` (names in both languages, SKU, size,
colour, photo) and the order keeps an `addressSnapshot`. Editing or deleting a product or an
address does not change past orders.

**Stock** lives in `inventory` as `quantity` and `reservedQuantity`. Available stock is
`quantity - reservedQuantity`.

- Adding to a cart takes a **timed hold** (`reservedQuantity` goes up; default 15 minutes,
  `StoreConfig.cart_hold_minutes`). Expired holds are released when someone next touches the
  stock or the cart.
- Placing an order converts the hold into a real deduction, in one transaction. If stock is
  short, expired holds are freed and the order is tried once more.
- Cancelling an order, deleting an item, lowering its quantity, or refunding a return puts
  units back.

**Orders** move through `PENDING → CONFIRMED → PROCESSING → SHIPPED → DELIVERED`, or to
`CANCELLED`. `RETURNED` is set by the system when every item has been refunded. The allowed
moves are in `packages/shared/src/constants/order-status.ts`; both apps import them.

**Permissions** are strings like `orders:write` stored on a role group. `x:write` implies
`x:read`. The Owner role has all of them. The web hides pages and buttons by permission; the
API enforces the same permission on every route. Hiding is convenience, the API is the lock.

**Languages.** Arabic (default, right-to-left) and English. Product and category names are
stored in both languages (`nameAr`, `nameEn`).

## Sensitive actions and the PIN

Removing or changing an order item, approving or refunding a return, and adjusting loyalty
points need the admin's PIN in addition to a permission. The PIN is stored hashed on the user
row, checked on the server, and locked after repeated failures. See [admin.md](admin.md).

## Mock mode

With `NEXT_PUBLIC_USE_MOCK=true` the web app answers from `apps/web/src/mocks` and saves to
`localStorage`, so the UI can be built without the API. `lib/api.ts`, `lib/account.ts` and
`lib/admin.ts` are the only places that choose between the mock and the real API; components
never know which one they use. See [frontend.md](frontend.md#mock-mode).
