import {
  CURRENCIES,
  DISCOUNT_TYPES,
  LOCALES,
  LOYALTY_TX_TYPES,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  RETURN_STATUSES,
} from '@abaya/shared';
import { describe, expect, it } from 'vitest';
import {
  Currency,
  DiscountType,
  Locale,
  LoyaltyTxType,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ReturnStatus,
} from '../generated/prisma/enums';

// The database enums and the @abaya/shared tuples must never drift apart.
describe('Prisma enums match @abaya/shared', () => {
  it.each([
    ['OrderStatus', OrderStatus, ORDER_STATUSES],
    ['PaymentMethod', PaymentMethod, PAYMENT_METHODS],
    ['PaymentStatus', PaymentStatus, PAYMENT_STATUSES],
    ['ReturnStatus', ReturnStatus, RETURN_STATUSES],
    ['LoyaltyTxType', LoyaltyTxType, LOYALTY_TX_TYPES],
    ['DiscountType', DiscountType, DISCOUNT_TYPES],
    ['Currency', Currency, CURRENCIES],
    ['Locale', Locale, LOCALES],
  ] as const)('%s', (_name, prismaEnum, sharedValues) => {
    expect(Object.values(prismaEnum).sort()).toEqual([...sharedValues].sort());
  });
});
