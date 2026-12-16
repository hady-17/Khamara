import type { Currency, Locale } from '../types/enums';

export const DEFAULT_LOCALE: Locale = 'ar';

/**
 * Store currency. All money values in the API are integers in the currency's
 * minor unit (USD cents), never floats. Orders record the currency they were
 * placed in, so adding currencies later doesn't change the meaning of old orders.
 */
export const DEFAULT_CURRENCY: Currency = 'USD';

/** Minor units per currency (USD: 2 → amounts are cents). */
export const CURRENCY_MINOR_UNITS: Readonly<Record<Currency, number>> = { USD: 2 };

export const PAGINATION = {
  defaultPageSize: 24,
  maxPageSize: 100,
} as const;

/** Default stock-hold length; the live value comes from StoreConfig.cart_hold_minutes. */
export const DEFAULT_CART_HOLD_MINUTES = 15;
export const MAX_CART_ITEM_QUANTITY = 10;

export const AUTH = {
  passwordMinLength: 8,
  passwordMaxLength: 128,
  otpLength: 6,
  pinMinLength: 4,
  pinMaxLength: 6,
} as const;
