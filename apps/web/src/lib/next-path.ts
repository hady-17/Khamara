/**
 * Where to go after signing in, from the ?next= in the address. Only the store's
 * own pages are allowed, so a link can't use the sign-in page to send people elsewhere.
 */
export const safeNextPath = (value: string | undefined): string =>
  value && /^\/(account|checkout|admin)(\/[a-z0-9-]+)*$/.test(value) ? value : '/account';
