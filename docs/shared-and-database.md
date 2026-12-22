# Shared package and database

## `@abaya/shared` (`packages/shared`)

The contract between web and API. Change a schema here and both apps see it.

```
src/
  schemas/    Zod schemas: common, auth, user, product, inventory, cart, shipping, order, loyalty, customer
  types/      Types inferred from the schemas (z.infer for outputs, z.input for form input), plus enums
  constants/  config (limits, currency, PIN length), order-status, return-status, roles
```

Conventions:

- A **schema** validates input on the server and in forms. `fooSchema` is the object,
  `Foo` (in `types/`) is its type. Request bodies end in `Schema` and are named after the action
  (`createReturnSchema`, `adjustPointsSchema`, `setPinSchema`).
- `patchOf(schema)` builds a PATCH body: every field optional, at least one required, defaults
  removed so leaving a field out never resets it.
- Shared building blocks in `common.schema.ts`: `idSchema` (UUID), `moneySchema`,
  `emailSchema`, `lebanesePhoneSchema`, `pinSchema` (4–6 digits), `textSchema(max)`,
  pagination.
- **State machines** are plain data so both apps agree: `ORDER_TRANSITIONS` /
  `canTransition`, `RETURN_TRANSITIONS` / `canTransitionReturn`, `returnRequiresPin`.
- **Permissions** (`constants/roles.ts`): resources `dashboard, products, categories, bundles,
orders, inventory, customers, shipping, loyalty, returns, audit, roles, users, settings`, each
  with `read` and `write`. `hasPermission(granted, required)` treats `write` as including `read`.
  `OWNER_ROLE` has all of them.
- Limits live in `constants/config.ts`: default locale `ar`, currency `USD`, cart hold 15
  minutes, max 10 per cart item, up to 20 photos of 10 MB per product, page size 24 (max 100),
  password 8–72 characters, PIN 4–6 digits.

Adding a field to an API payload: change the schema here, then the service, then the form.
TypeScript will point at what else needs updating.

## `@abaya/db` (`packages/db`)

Prisma 7 with the `pg` driver adapter. The schema is `prisma/schema.prisma`; the client is
generated into `src/generated/prisma` on `npm install` (`postinstall`). Columns are snake_case
in Postgres and camelCase in code.

### Models

| Group     | Models                                                                                                                                                             |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Access    | `RoleGroup` (name, permissions[]), `User` (profile, role, `pinHash`, `isActive`), `Address`                                                                        |
| Catalogue | `Category` (tree), `Product`, `ProductImage`, `Variant` (size, colour, SKU, `priceOverride`), `Inventory` (`quantity`, `reservedQuantity`), `Bundle`, `BundleItem` |
| Cart      | `Cart` (user or guest `sessionId`), `CartItem` (with `holdExpiresAt`)                                                                                              |
| Orders    | `Order` (sequential `orderNumber` from 10001), `OrderItem` (price and product snapshot), `OrderStatusEvent` (timeline), `Payment`, `Return`                        |
| Shipping  | `ShippingZone` (regions[], fee)                                                                                                                                    |
| Loyalty   | `LoyaltyCard` (one per customer), `LoyaltyTx` (`EARN`, `REDEEM`, `MANUAL`)                                                                                         |
| Admin     | `AuditLog` (append-only), `StoreConfig` (single row: hold minutes, points per USD, defaults)                                                                       |

Enums mirror `@abaya/shared`: `OrderStatus`, `PaymentMethod` (`COD`, `WHISH`), `PaymentStatus`,
`ReturnStatus`, `LoyaltyTxType`, `DiscountType`, `Currency`, `Locale`.

Things worth knowing:

- `OrderItem.variantId` is nullable (`onDelete: SetNull`) so a variant can be deleted while old
  orders still show what was bought, via `productSnapshot`.
- At most one default `Address` per user; the address service keeps that true.
- `User.pinHash` holds a scrypt hash (`salt:hash`). Customers have no `roleGroupId`; admins do.
  "Customer" queries filter on `roleGroupId: null`.
- Loyalty: `StoreConfig.loyaltyPointsPerUsd` points per whole dollar, awarded when an order is
  delivered. Manual adjustments are `MANUAL` rows with the admin's id and need the PIN.

### Commands

```bash
npm run db:deploy      # apply migrations (safe on any database)
npm run db:migrate     # create a migration after editing schema.prisma (development DB only)
npm run db:seed        # sample categories, products, shipping zones
npm run db:studio      # browse data
npm run db:make-owner -- you@example.com   # give an existing Supabase user the Owner role
npm run db:generate    # regenerate the client
```

Use `DATABASE_URL` (pooled, port 6543) at runtime and `DIRECT_URL` (port 5432) for migrations.

## Other packages

- `@abaya/logger`: structured logger; the API adds the request id and user id to every line.
- `@abaya/queue`: reserved for background jobs (Redis via `docker-compose.yml`); nothing uses it yet.
