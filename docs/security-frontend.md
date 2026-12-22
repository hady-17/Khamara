# Frontend security review (`apps/web`)

Checked on 2026-12-22. Scope: the Next.js app only. The API's own checks (authorization,
validation, rate limits, PIN lockout) are in [api.md](api.md).

## What was checked

| Area                                                                         | Result                                                                                                                                                        |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| XSS sinks (`dangerouslySetInnerHTML`, `innerHTML`, `eval`, `document.write`) | None in the app. React escapes all server text, including error messages                                                                                      |
| Open redirects                                                               | `safeNextPath` allows only `/account`, `/checkout` and `/admin` paths after sign-in. Covered by tests                                                         |
| Links built from data                                                        | `mailto:` and `tel:` links use a fixed scheme. Internal links use slugs and UUIDs from the API. No `target="_blank"` or `window.open`                         |
| Locale route param                                                           | Validated by `resolveLocale` / `hasLocale`; anything else is a 404                                                                                            |
| Secrets in the browser                                                       | `next.config.ts` copies only `NEXT_PUBLIC_*` and `SENTRY_AUTH_TOKEN` from the root `.env`, so the database URL and Supabase secret key can't reach the bundle |
| Console logging of data                                                      | None                                                                                                                                                          |
| File upload (product photos)                                                 | The browser checks type and size before sending; the API checks and re-encodes the file                                                                       |
| Password and PIN fields                                                      | `type="password"`, correct `autocomplete` values; the PIN field turns autofill off                                                                            |
| Admin pages                                                                  | Redirect to sign-in when signed out, show "no access" without permissions, and are `noindex`. The API enforces every permission                               |
| Dependencies (`npm audit --omit=dev`)                                        | Two high findings, both `mysql2` via `prisma` in the API/database tooling. Nothing in the browser bundle. Needs a Prisma upgrade decision on the backend side |
| Third-party scripts, fonts, CDNs                                             | None. Fonts are self-hosted by `next/font`; no external URLs in the code                                                                                      |

## Gaps found and fixed

1. **No security headers.** Added in `next.config.ts` for every route: a Content Security
   Policy (own origin only; connections limited to this site, the API and Supabase; no plugins,
   no framing, no `<base>`, forms only to this site), `X-Content-Type-Options`,
   `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`
   (camera, microphone, geolocation, payment off), `Cross-Origin-Opener-Policy`, and, when
   `NEXT_PUBLIC_APP_URL` is https, HSTS and `upgrade-insecure-requests`. `X-Powered-By` is
   removed. Development additionally allows eval and the hot-reload socket.
2. **Demo data could ship to production.** In mock mode any password opens the owner account
   and the PIN is 1234. A production build now **fails** if `NEXT_PUBLIC_USE_MOCK=true`.
3. **API over plain HTTP in production.** A production build now fails if `NEXT_PUBLIC_API_URL`
   isn't https (localhost is allowed, so `next build` still works on a developer machine).
4. **PIN field autofill.** The PIN dialog now sets `autocomplete="off"`.
5. **Wrong PIN signed the admin out.** The web treated 401 as "wrong PIN", but a 401 ends the
   session. The API now answers 403 `INVALID_PIN`, and the web handles it with `isPinError`.

Verified by building and requesting a page: all headers are present, and both build guards stop
the build with a clear message. Not verified in a browser: click through the storefront, the
3D accent and the admin once with a real deployment, and watch the console for CSP violations.

## Remaining risks (need a decision or backend work)

| Risk                                                         | Why it matters                                                                | Suggested fix                                                                                                                                                        |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Session tokens live in `localStorage` (`khamara-session`)    | Any XSS could read them, including the refresh token                          | Move to `httpOnly` `SameSite=Lax` cookies set by the API or by Next route handlers; then add CSRF protection. The CSP above makes XSS harder but is not a substitute |
| CSP allows `'unsafe-inline'` scripts                         | Next.js inlines bootstrap scripts                                             | Generate a nonce per request in `proxy.ts` and use `'strict-dynamic'`. Pages must then render dynamically                                                            |
| Admin screens are guarded in the browser only                | Someone can open the page code, but not data or actions: the API refuses them | Optional: also check the session in `proxy.ts` once tokens are in cookies                                                                                            |
| PIN lockout counted in API memory                            | Resets on restart, not shared between servers                                 | Store failures in Redis or the database                                                                                                                              |
| Admin-supplied photo URL (`POST /admin/products/:id/images`) | Server-side URL input                                                         | API should accept only its own Supabase storage URLs                                                                                                                 |
| `mysql2` advisory                                            | Dev tooling dependency                                                        | Update Prisma when a fixed release is out                                                                                                                            |

## Checklist for new frontend code

- Render API text as text; never `dangerouslySetInnerHTML`.
- Build links only from slugs, UUIDs and fixed schemes; validate any `?next=` with `safeNextPath`.
- New external host (images, API, analytics)? Add it to the CSP in `next.config.ts` on purpose.
- Never prefix a secret with `NEXT_PUBLIC_`.
- Sensitive action? Ask for the PIN with `PinDialog` and let the API verify it.
- Keep permission checks in the UI for convenience only; add the real check on the API.
