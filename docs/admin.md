# Admin dashboard

For people running the store and for developers extending the dashboard. It lives at
`/ar/admin` and `/en/admin`.

## Getting in

1. Create the user in Supabase (**Authentication → Users**, auto-confirm on).
2. `npm run db:make-owner -- you@example.com` gives that user the **Owner** role (all permissions).
3. Sign in at `/auth/login`, then open `/admin`.
4. Set your PIN: **Security** in the sidebar (see below).

Other admins get a **role group** with a chosen list of permissions. The sidebar shows only the
pages their permissions allow, and the API refuses anything else.

## Pages

| Page            | What you can do                                                                                 | Permission                  |
| --------------- | ----------------------------------------------------------------------------------------------- | --------------------------- |
| Overview        | 30-day sales chart, comparison with the previous 30 days, order counts by status, recent orders | `dashboard:read`            |
| Orders          | Search and filter; open an order; move it along the statuses; cancel with a reason              | `orders:read` / `write`     |
| New order       | Take an order by phone or in person for a guest or an account, pick pieces and a shipping zone  | `orders:write`              |
| Order detail    | Edit or remove items (PIN), log and process returns, see the status timeline                    | `orders:write`, `returns:*` |
| Customers       | Sortable table of accounts with orders, money spent and points; detail page with history        | `customers:read`            |
| Customer detail | Add or remove loyalty points with a note (PIN)                                                  | `loyalty:write`             |
| Products        | Create and edit products, variants (size, colour, SKU, price), photos (upload, reorder, delete) | `products:*`                |
| Categories      | Category tree                                                                                   | `categories:*`              |
| Stock           | See available and held units, set stock                                                         | `inventory:*`               |
| Security        | Set or change your PIN                                                                          | any admin                   |

## Order statuses

`PENDING → CONFIRMED → PROCESSING → SHIPPED → DELIVERED`. An order can be **cancelled**
before it is delivered (stock goes back). `RETURNED` is set automatically when every item has
been refunded. Delivering an order awards loyalty points.

## The PIN

The PIN is a second confirmation for actions that change money or stock after an order exists.

| Action                                | PIN needed |
| ------------------------------------- | ---------- |
| Change an item's quantity in an order | Yes        |
| Remove an item from an order          | Yes        |
| Approve or refund a return            | Yes        |
| Reject a return, or log one           | No         |
| Add or remove loyalty points          | Yes        |

Rules:

- 4 to 6 digits. Set and change it on **Security**. Changing an existing PIN asks for the
  current one.
- Five wrong PINs lock your account's PIN for 15 minutes.
- Items can be edited only while the order is **Pending** or **Confirmed**, and the last item
  can't be removed (cancel the order instead).
- The PIN is stored hashed and checked by the API, never in the browser.
- In mock mode the demo PIN is `1234`.

## Returns

1. Open a **delivered** order and choose **Log return**: pick the item, quantity (not more than
   was bought and not already returned) and the reason. Status: _Requested_.
2. **Approve** (PIN) or **Reject**.
3. **Refund** (PIN): enter the refund amount (not above the items' price). The units go back
   into stock. When all items of the order are refunded the order becomes _Returned_.

## Extending the dashboard (developers)

1. Add the schema to `packages/shared`, the route to the API module (with
   `requirePermission`), and a test in `apps/api/src/__tests__`.
2. Add a function to `apps/web/src/lib/admin.ts` with the mock branch and the API call, and the
   mock to `apps/web/src/mocks/admin.ts`.
3. Build the page with `AdminPage` (title and permission) and `Sheet`; load with `useLoad`.
4. Add the sidebar entry to `PAGES` in `AdminShell.tsx` and the strings to both message files.
5. For a sensitive action, ask the PIN with `PinDialog`, send `pin` in the body, and call
   `verifyPin` in the service.
