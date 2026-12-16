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

/** Largest amount a Postgres integer column can hold ($21,474,836.47). */
export const MAX_MONEY = 2_147_483_647;

export const MAX_STOCK = 1_000_000;

export const PRODUCT_IMAGES = {
  maxPerProduct: 20,
  maxUploadBytes: 10 * 1024 * 1024,
  uploadTypes: ['image/jpeg', 'image/png', 'image/webp'],
} as const;

export const PAGINATION = {
  defaultPageSize: 24,
  maxPageSize: 100,
  maxPage: 10_000,
} as const;

/** Default stock-hold length; the live value comes from StoreConfig.cart_hold_minutes. */
export const DEFAULT_CART_HOLD_MINUTES = 15;
export const MAX_CART_ITEM_QUANTITY = 10;

/** Request header that identifies a guest's cart. The value is `sessionId` from the cart response. */
export const CART_SESSION_HEADER = 'X-Cart-Session';

export const AUTH = {
  passwordMinLength: 8,
  /** Supabase Auth hashes with bcrypt, which reads at most 72 bytes. */
  passwordMaxLength: 72,
  otpLength: 6,
  pinMinLength: 4,
  pinMaxLength: 6,
} as const;
