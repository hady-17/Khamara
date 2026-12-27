# Frontend (`apps/web`)

Next.js 16 (App Router, Turbopack), React 19, Tailwind CSS 4, next-intl 4, Zustand 5,
`@react-three/fiber` for the 3D accent. Source is in `apps/web/src`.

> `apps/web/AGENTS.md` warns that this Next.js version has breaking changes. Check
> `node_modules/next/dist/docs/` before relying on older Next.js knowledge.

## Folders

| Folder          | What lives there                                                                                                         |
| --------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `app/[locale]/` | Routes. `(store)` is the public site, `admin` the dashboard                                                              |
| `components/`   | `ui` (Button, Field, Price, Drawer, icons), `layout`, `product`, `cart`, `checkout`, `auth`, `account`, `admin`, `three` |
| `lib/`          | API clients and helpers (see below)                                                                                      |
| `hooks/`        | `useAuth` (`useUser`, `useCan`), `useLoad`, `useFormErrors`, `useHydrated`, `useMediaQuery`                              |
| `stores/`       | Zustand: `authStore` (session), `cartStore`, `uiStore`                                                                   |
| `i18n/`         | next-intl routing, request config, typed navigation (`Link`, `useRouter`)                                                |
| `messages/`     | `en.json` and `ar.json`, same keys in both                                                                               |
| `mocks/`        | Offline data for mock mode                                                                                               |
| `styles/`       | Tailwind entry and design tokens                                                                                         |
| `proxy.ts`      | Next 16 "proxy" (was middleware): locale detection and routing                                                           |

## Routes

Every route lives under `/[locale]` (`ar` or `en`; `ar` is the default).

| Public                                                                  | Page                                                    |
| ----------------------------------------------------------------------- | ------------------------------------------------------- |
| `/`                                                                     | Home                                                    |
| `/products`, `/products/[slug]`                                         | Catalogue and product page                              |
| `/cart`, `/checkout`                                                    | Cart and cash-on-delivery checkout (guest or signed in) |
| `/auth/login`, `/auth/register`                                         | Sign in and sign up                                     |
| `/account`, `/account/orders`, `/account/addresses`, `/account/loyalty` | Customer area                                           |

| Admin (needs an admin account)              | Permission to open it                                       |
| ------------------------------------------- | ----------------------------------------------------------- |
| `/admin`                                    | `dashboard:read` (sales chart, stat figures, recent orders) |
| `/admin/orders`, `/admin/orders/[id]`       | `orders:read`                                               |
| `/admin/orders/new`                         | `orders:write`                                              |
| `/admin/customers`, `/admin/customers/[id]` | `customers:read`                                            |
| `/admin/products`, `/new`, `/[id]`          | `products:read` / `write`                                   |
| `/admin/categories`                         | `categories:read`                                           |
| `/admin/inventory`                          | `inventory:read`                                            |
| `/admin/security`                           | any admin (set or change the PIN)                           |

`AdminPage` (`components/admin/AdminPage.tsx`) wraps every admin page: it checks the permission
and shows `NoAccess` otherwise. `AdminShell` renders the sidebar and filters it by permission.

## Talking to the API

Three modules, all browser-side:

- **`lib/api.ts`**: `request()` (adds `/api`, parses `{ error }` into `ApiRequestError`, handles
  204), the public catalogue calls (`getProducts`, `searchProducts`, `getProduct`,
  `getCategories`, shipping zones), guest cart and guest checkout, `toQuery()`, `USE_MOCK`, and
  `isPinError()`.
- **`lib/account.ts`**: sign in, sign up, sign out, session renewal, `authed()` (the signed-in
  fetch), profile, addresses, orders, loyalty card, customer checkout.
- **`lib/admin.ts`**: everything the dashboard calls. Each function is
  `if (USE_MOCK) return (await mocks()).x(); return data(authed('/admin/...'))`.

### Session

The session (`accessToken`, `refreshToken`, `expiresAt`, `user`) is kept in `authStore`,
persisted to localStorage as `khamara-session`. `authed()`:

1. Renews the token a minute before it expires. A refresh token works once, so calls in one
   tab share a single renewal and a Web Lock keeps other tabs waiting.
2. Sends `Authorization: Bearer <token>`.
3. On `401` or `ACCOUNT_DISABLED`, clears the session.

This is why a wrong PIN must not be a 401: the API returns **403 `INVALID_PIN`**.

### Loading data in components

`useLoad(fn)` runs `fn` in the browser and returns `{ data, failed, reload }`. `fn` must be a
stable function (module-level or `useCallback`). `LoadState` shows the spinner or the retry
button. Forms read fields with `fieldText(form, name)` and validate with the shared Zod schema
through `useFormErrors().check(schema, input, form)`, which marks and focuses the bad fields.

### Errors

`ApiRequestError` has `status`, `code` and `message`. `isPinError(err)` is true for
`INVALID_PIN`, `PIN_LOCKED` and `PIN_NOT_SET`; the PIN dialog shows those itself.

## Internationalisation and RTL

- `i18n/routing.ts` sets locales and the default. `getDirection(locale)` gives `rtl` for `ar`.
- Use `Link`, `useRouter` and `usePathname` from `@/i18n/navigation`, not `next/link`, so the
  locale prefix is kept.
- Strings: `useTranslations('Namespace')`. Add every key to **both** `messages/en.json` and
  `messages/ar.json`. Admin strings are under `Admin.*`.
- Use logical Tailwind classes (`ms-`, `ps-`, `text-start`, `rtl:` variants) instead of
  left/right so one layout works in both directions. Numbers, SKUs and phone numbers sit in
  `<bdi dir="ltr">`.
- Fonts: Commissioner and IBM Plex Arabic for text, Ibarra and Amiri for headings (Arabic
  letters fall through to the second face).

## Design tokens

Defined in `styles/*.css` with Tailwind 4's `@theme`:

| Token                                                           | Value / use                   |
| --------------------------------------------------------------- | ----------------------------- |
| `forest` `#1e3528`                                              | Primary dark green            |
| `ivory` `#f5efe6`                                               | Page background               |
| `paper` `#fcf8f1`                                               | Cards on the page             |
| `espresso` `#3b2618`                                            | Text                          |
| `burgundy` `#4a1c24`                                            | Errors, destructive actions   |
| `champagne` `#e3d5c1`                                           | Soft fills                    |
| `foil` `#c08a66`, `foil-deep` `#8a5236`, `foil-light` `#ebc4a6` | Rose gold accents             |
| `shadow-rest / lift / press / feature / satin`                  | Brown, never black, elevation |

## Admin components worth knowing

| Component                                                     | Purpose                                                               |
| ------------------------------------------------------------- | --------------------------------------------------------------------- |
| `AdminOverview`, `SalesChart`                                 | Overview: 30-day sales chart (inline SVG, RTL-aware) and stat figures |
| `OrderList`, `OrderView`                                      | Order table with filters; order detail with status actions            |
| `OrderEdit`                                                   | Change quantity or remove an item (PIN)                               |
| `ReturnPanel`                                                 | Log a return, approve, reject, refund (PIN for approve/refund)        |
| `ManualOrder`                                                 | Create an order for a guest or an existing customer                   |
| `CustomerList`, `CustomerView`                                | Sortable customer table; detail with orders and loyalty               |
| `PinDialog`                                                   | Reusable PIN prompt. `onConfirm(pin)` throws to show an error         |
| `PinSettings`                                                 | Set or change the admin PIN                                           |
| `ProductEditor`, `VariantTable`, `PhotoManager`, `NewProduct` | Catalogue editing                                                     |
| `CategoryManager`, `InventoryList`                            | Category tree and stock levels                                        |
| `ConfirmDelete`                                               | Two-step delete button                                                |

## Mock mode

Set `NEXT_PUBLIC_USE_MOCK=true` in the root `.env` (restart `next dev`). Data comes from
`src/mocks` and changes are saved in localStorage under `khamara-mock-*` keys; clear them to
reset. The demo admin PIN is `1234` until changed on `/admin/security`. See `mocks/README.md`
for the product photos' credits. Set it to `false` to use the real API.

## Commands

From the repo root: `npm run dev:web`, `npm run build:web`. Inside `apps/web`: `npx tsc --noEmit`,
`npx vitest run`. Tests live in `src/__tests__`.

## Performance notes

Measured on a production build with a throttled connection (150 ms latency, 1.6 Mbit/s, 4x slower CPU), median of three runs.

| Page           | Largest paint before | after           |
| -------------- | -------------------- | --------------- |
| Home (en / ar) | 1.64 s / 2.04 s      | 1.53 s / 1.60 s |
| Products       | 1.48 s               | 1.26 s          |
| Product        | 1.72 s               | 1.61 s          |
| Cart           | 1.19 s               | 1.08 s          |

What helps, and what was tried and dropped:

- **Photos** are served as AVIF (WebP as fallback) and kept for a day: about 30% fewer image bytes. Files in `public/images`, `fonts` and `models` are cached for a day.
- **The 3D cloth** starts once the browser is idle, and not at all when the visitor has Data Saver on. The painted folds show first.
- **Product page** asks for the product, shipping zones and categories at once.
- **Navigation feedback**: `NavProgress` shows a thin bar at the top only when a click takes longer than 150 ms.
- **Dropped:** `loading.tsx` skeletons (instant feedback, but real content arrived 170 ms to 450 ms later, because most catalogue calls are cached and fast); a fade-in on every page (it pushed home's largest paint from 1.6 s to 3.5 s); loading Arabic fonts only on Arabic pages (Next.js preloads every font a layout imports, so there is no saving; the lazy copies only added bytes).
- **Known cost:** about 300 KB of fonts on every page, including 106 KB of Amiri. Dropping to fewer Arabic weights or a variable font would be the next saving.
