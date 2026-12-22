# API (`apps/api`)

Express 5, TypeScript, Zod, Prisma 7 on Postgres (Supabase), Supabase Auth and Storage, `jose`
for token verification, `sharp` for photos. Runs on port 4000; every route is under `/api`.

## Folder layout

```
src/
  index.ts, app.ts        Server start, middleware order and route mounting
  config/                 env.ts (validated settings), cors.ts, rate-limit.ts
  middleware/             auth, rbac, validate, error-handler, request-id
  lib/                    http-error, audit, pin, access-token, supabase, prisma-error, product-images
  modules/<name>/         <name>.router.ts → .controller.ts → .service.ts (+ .validator.ts, .mapper.ts)
  __tests__/              Route tests (start the app, mock services; no database needed)
```

A module's **router** lists routes and their middleware, the **controller** reads validated
input and shapes the response, the **service** holds the logic and talks to Prisma.

## Conventions

- **Success:** `{ "data": ... }`. Lists: `{ "data": [...], "meta": { page, pageSize, total, totalPages } }`.
  Deleting returns `204` with no body.
- **Errors:** `{ "error": { "code", "message", "details?", "requestId" } }`. Throw `HttpError`
  anywhere; `error-handler.ts` turns it into the response. Unknown errors become
  `500 INTERNAL_ERROR` (message hidden in production). Include `requestId` when reporting a bug.
- **Validation:** `validate({ body, params, query })` parses with a Zod schema from
  `@abaya/shared` and fails with `400 BAD_REQUEST` and `details: [{ location, path, message }]`.
  Controllers read the result with `validated<typeof schema>(req, 'body')`.
- **Pagination:** `?page=1&pageSize=24` (max 100).
- **Money:** integer cents. **Dates:** ISO-8601 strings. **IDs:** UUIDs.
- **Audit:** admin changes call `recordAudit(tx, actor, {...})` inside the same transaction, so a
  change never exists without its audit row (`AuditLog`: action, entity, before/after, IP, request id).
- **Rate limits** (per IP, 15 minutes): all routes 300; register 10; failed logins 10;
  checkout 20.

## Authentication and permissions

Sign-in goes through Supabase Auth; the API holds no passwords.

1. `POST /api/auth/login` returns `{ accessToken, refreshToken, expiresAt, user }`.
2. The client sends `Authorization: Bearer <accessToken>`.
3. `authenticate` verifies the JWT, then **loads the user row on every request**, so disabling
   an account or changing a role applies immediately. The first sign-in creates a customer row.
4. `requirePermission('orders:write')` checks the role group's permission list.
5. `optionalAuth` (cart) lets guests through but still rejects a bad token.

Guests identify their cart with the `X-Cart-Session` header.

## Routes

`Auth` = signed in. `Perm` = permission needed (`x:write` also grants `x:read`).

### Public

| Method | Path                         | Notes                                                                                       |
| ------ | ---------------------------- | ------------------------------------------------------------------------------------------- |
| GET    | `/health`                    | `{ status, uptime }`                                                                        |
| GET    | `/products`                  | Filters: `category`, `size`, `color`, `minPrice`, `maxPrice`, `inStock`, `sort`, pagination |
| GET    | `/products/search?q=`        | Text search                                                                                 |
| GET    | `/products/:slug`            | Detail with variants, photos, availability                                                  |
| GET    | `/categories`                | Category tree                                                                               |
| GET    | `/categories/:slug/products` | Same filters as `/products`                                                                 |
| GET    | `/shipping-zones`            | Zones, regions and fees                                                                     |

### Auth

| Method | Path             | Notes                                                                      |
| ------ | ---------------- | -------------------------------------------------------------------------- |
| POST   | `/auth/register` | Returns `{ session }`; `session` is null if email confirmation is required |
| POST   | `/auth/login`    | Rate-limited on failures                                                   |
| POST   | `/auth/refresh`  | A refresh token works once                                                 |
| POST   | `/auth/logout`   |                                                                            |

Password reset, phone codes and Google/Apple sign-in are not built yet.

### Cart (guest or signed in)

| Method | Path              | Notes                                                   |
| ------ | ----------------- | ------------------------------------------------------- |
| GET    | `/cart`           | Returns the cart and `sessionId` for guests             |
| POST   | `/cart/items`     | `{ variantId, quantity }`; takes a timed stock hold     |
| PATCH  | `/cart/items/:id` | Change quantity                                         |
| DELETE | `/cart/items/:id` |                                                         |
| POST   | `/cart/merge`     | Auth. Moves a guest cart into the account after sign-in |

Max 10 per item (`MAX_CART_ITEM_QUANTITY`).

### Checkout

| Method | Path              | Notes                                                                           |
| ------ | ----------------- | ------------------------------------------------------------------------------- |
| POST   | `/checkout`       | Auth. `addressId` or `address`, `shippingZoneId`, optional `expectedTotal`      |
| POST   | `/checkout/guest` | `sessionId`, `contact { fullName, phone, email? }`, `address`, `shippingZoneId` |

Cash on delivery only. Everything happens in one transaction. If `expectedTotal` no longer
matches, the API answers `409 TOTAL_CHANGED` with the new totals instead of charging a different amount.

### Account (Auth)

| Method       | Path                                     | Notes                                  |
| ------------ | ---------------------------------------- | -------------------------------------- |
| GET          | `/account/profile`                       |                                        |
| PATCH        | `/account/profile`                       | `fullName`, `phone`, `preferredLocale` |
| GET/POST     | `/account/addresses`                     | The first address becomes the default  |
| PATCH/DELETE | `/account/addresses/:id`                 | Deleting the default promotes another  |
| GET          | `/account/orders`, `/account/orders/:id` | The customer's own orders              |
| GET          | `/account/loyalty`                       | Card number, balance, transactions     |

### Admin (`/admin`, Auth + permission)

| Method            | Path                                        | Perm                                      | Notes                                                                       |
| ----------------- | ------------------------------------------- | ----------------------------------------- | --------------------------------------------------------------------------- |
| GET               | `/admin/dashboard`                          | `dashboard:read`                          | 30-day sales by day, previous-period total, status counts, 10 recent orders |
| GET/POST          | `/admin/products`                           | `products:read`/`write`                   | List includes inactive                                                      |
| GET/PATCH/DELETE  | `/admin/products/:id`                       | `products:*`                              |                                                                             |
| POST/PATCH/DELETE | `/admin/products/:id/variants[/:variantId]` | `products:write`                          |                                                                             |
| POST              | `/admin/products/:id/images`                | `products:write`                          | Attach an image by URL                                                      |
| POST              | `/admin/products/:id/images/upload`         | `products:write`                          | Raw `image/jpeg                                                             | png | webp` body, max 10 MB, resized with sharp, stored in Supabase Storage |
| PATCH/DELETE      | `/admin/products/:id/images/:imageId`       | `products:write`                          |                                                                             |
| GET/POST          | `/admin/categories`                         | `categories:read`/`write`                 | Tree                                                                        |
| PATCH/DELETE      | `/admin/categories/:id`                     | `categories:write`                        |                                                                             |
| GET               | `/admin/inventory`                          | `inventory:read`                          | Filter and paginate                                                         |
| PATCH             | `/admin/inventory/:variantId`               | `inventory:write`                         | Set or adjust stock; refuses to drop below held units                       |
| GET               | `/admin/orders`                             | `orders:read`                             | `status`, `q`, pagination                                                   |
| POST              | `/admin/orders`                             | `orders:write`                            | Manual order for an account (`customerId`) or a guest (`guest`)             |
| GET               | `/admin/orders/:id`                         | `orders:read`                             | Includes email, cancel reason, status events                                |
| PATCH             | `/admin/orders/:id/status`                  | `orders:write`                            | Only allowed transitions; `RETURNED` is system-only                         |
| POST              | `/admin/orders/:id/cancel`                  | `orders:write`                            | `{ reason }`; restores stock                                                |
| PATCH             | `/admin/orders/:id/items/:itemId`           | `orders:write` + PIN                      | `{ quantity, pin }`                                                         |
| DELETE            | `/admin/orders/:id/items/:itemId`           | `orders:write` + PIN                      | `{ pin }`; last item refused                                                |
| GET               | `/admin/returns?orderId=`                   | `returns:read`                            |                                                                             |
| POST              | `/admin/returns`                            | `returns:write`                           | Delivered orders only                                                       |
| PATCH             | `/admin/returns/:id`                        | `returns:write` (+ PIN to approve/refund) | `REFUNDED` needs `refundAmount`                                             |
| GET               | `/admin/customers`, `/admin/customers/:id`  | `customers:read`                          | `?q=` searches name, email, phone                                           |
| POST              | `/admin/loyalty/:userId/adjust`             | `loyalty:write` + PIN                     | `{ points, note, pin }`                                                     |

Order and return rules in detail:

- Items can only be edited while the order is `PENDING` or `CONFIRMED` (`409 ORDER_LOCKED`).
  Removing an item or lowering a quantity returns units to stock; raising a quantity takes
  stock (`409 OUT_OF_STOCK` if short). Totals and the unpaid payment are recalculated.
- A return can be logged only on a `DELIVERED` order, and not for more units than remain
  (`RETURN_TOO_MANY`). `REQUESTED → APPROVED | REJECTED`, `APPROVED → REFUNDED`. On
  `REFUNDED` the units go back on the shelf; when every item is fully refunded the order
  becomes `RETURNED`.
- Loyalty points are never allowed to go below zero (`NOT_ENOUGH_POINTS`).

**Not built yet:** `PUT /admin/pin` (set or change the admin PIN; body `{ pin, currentPin? }`,
see `setPinSchema`). Until it exists, set a PIN with `npm run pin:set -w apps/api -- <email> <pin>`.

## PIN checks

`lib/pin.ts`: `hashPin` (scrypt, `salt:hash`), `verifyPin(adminId, pin)`. A wrong PIN is
`403 INVALID_PIN`, not 401 (a 401 would sign the admin out in the web app). Five wrong tries
lock that admin for 15 minutes (`429 PIN_LOCKED`; counted in memory, per server process). No
PIN set yet is `403 PIN_NOT_SET`.

## Error codes

| Status | Codes                                                                                                                                                                                                 |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 400    | `BAD_REQUEST`, `NO_DELIVERY`, `PHONE_REQUIRED`, `WEAK_PASSWORD`                                                                                                                                       |
| 401    | `UNAUTHORIZED`, `INVALID_CREDENTIALS`                                                                                                                                                                 |
| 403    | `FORBIDDEN`, `ACCOUNT_DISABLED`, `EMAIL_NOT_CONFIRMED`, `SIGNUP_DISABLED`, `INVALID_PIN`, `PIN_NOT_SET`                                                                                               |
| 404    | `NOT_FOUND`                                                                                                                                                                                           |
| 409    | `CONFLICT`, `EMAIL_TAKEN`, `CART_EMPTY`, `ITEM_UNAVAILABLE`, `OUT_OF_STOCK`, `TOTAL_CHANGED`, `ORDER_LOCKED`, `ORDER_NOT_DELIVERED`, `LAST_ITEM`, `RETURN_TOO_MANY`, `NOT_ENOUGH_POINTS`, `NO_CHANGE` |
| 413    | `PAYLOAD_TOO_LARGE`                                                                                                                                                                                   |
| 429    | `TOO_MANY_REQUESTS`, `PIN_LOCKED`                                                                                                                                                                     |
| 500    | `INTERNAL_ERROR`, `CARD_FAILED`                                                                                                                                                                       |

## Tests

`npm test` runs Vitest across the repo. Route tests in `src/__tests__` start the app and mock the
services and token check, so they need no database. Add a test file next to the existing ones for each
new module.
