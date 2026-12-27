import { describe, expect, it } from 'vitest';
import {
  adjustPointsSchema,
  checkoutSchema,
  createBundleSchema,
  lebanesePhoneSchema,
  paginationQuerySchema,
  pinSchema,
  productListQuerySchema,
  registerSchema,
} from '../index';

const uuid = '3f2b8c1e-7d4a-4b6e-9c2d-1a5e8f7b6c3d';
const otherUuid = '9a1d4c7e-2b3f-4e5a-8c6d-0f1e2d3c4b5a';

describe('lebanesePhoneSchema', () => {
  it.each([
    ['03 123 456', '+9613123456'],
    ['+961 3 123456', '+9613123456'],
    ['0096170123456', '+96170123456'],
    ['70-123-456', '+96170123456'],
    ['81 234 567', '+96181234567'],
    ['+96176123456', '+96176123456'],
  ])('normalises %s → %s', (input, expected) => {
    expect(lebanesePhoneSchema.parse(input)).toBe(expected);
  });

  it.each(['01 123 456', '72123456', '3123', '+1 555 123 4567', 'abc'])('rejects %s', (input) => {
    expect(lebanesePhoneSchema.safeParse(input).success).toBe(false);
  });
});

describe('pinSchema', () => {
  it('accepts 4-6 digits only', () => {
    expect(pinSchema.safeParse('1234').success).toBe(true);
    expect(pinSchema.safeParse('123456').success).toBe(true);
    expect(pinSchema.safeParse('123').success).toBe(false);
    expect(pinSchema.safeParse('1234567').success).toBe(false);
    expect(pinSchema.safeParse('12a4').success).toBe(false);
  });
});

describe('pagination & list queries', () => {
  it('coerces query strings and applies defaults', () => {
    expect(paginationQuerySchema.parse({})).toEqual({ page: 1, pageSize: 24 });
    expect(paginationQuerySchema.parse({ page: '3', pageSize: '10' })).toEqual({
      page: 3,
      pageSize: 10,
    });
  });

  it('caps page size', () => {
    expect(paginationQuerySchema.safeParse({ pageSize: '1000' }).success).toBe(false);
  });

  it('parses product filters', () => {
    const q = productListQuerySchema.parse({
      category: 'black-abayas',
      inStock: 'true',
      minPrice: '5000',
    });
    expect(q).toMatchObject({
      category: 'black-abayas',
      inStock: true,
      minPrice: 5000,
      sort: 'newest',
    });
  });
});

describe('auth', () => {
  it('lower-cases email and enforces password length', () => {
    const r = registerSchema.parse({
      email: ' Sara@Example.COM ',
      password: 'longenough',
      fullName: 'Sara',
    });
    expect(r.email).toBe('sara@example.com');
    expect(
      registerSchema.safeParse({ email: 'a@b.co', password: 'short', fullName: 'x' }).success,
    ).toBe(false);
  });
});

describe('checkout', () => {
  it('accepts a saved address id or a new address', () => {
    expect(checkoutSchema.safeParse({ shippingZoneId: uuid, addressId: uuid }).success).toBe(true);
    const withAddress = checkoutSchema.parse({
      shippingZoneId: uuid,
      address: { line1: 'Hamra St', city: 'Beirut', region: 'Beirut' },
    });
    expect(withAddress.paymentMethod).toBe('COD');
  });

  it('requires one of addressId / address', () => {
    expect(checkoutSchema.safeParse({ shippingZoneId: uuid }).success).toBe(false);
  });

  it('only allows COD for now', () => {
    expect(
      checkoutSchema.safeParse({ shippingZoneId: uuid, addressId: uuid, paymentMethod: 'WHISH' })
        .success,
    ).toBe(false);
  });
});

describe('admin inputs', () => {
  it('caps percentage bundle discounts at 100', () => {
    const base = {
      slug: 'eid-set',
      nameEn: 'Eid set',
      nameAr: 'طقم العيد',
      items: [
        { productId: uuid, quantity: 1 },
        { productId: otherUuid, quantity: 1 },
      ],
    };
    expect(
      createBundleSchema.safeParse({ ...base, discountType: 'PERCENTAGE', discountValue: 150 })
        .success,
    ).toBe(false);
    expect(
      createBundleSchema.safeParse({ ...base, discountType: 'FIXED', discountValue: 150 }).success,
    ).toBe(true);
  });

  it('rejects zero-point loyalty adjustments', () => {
    expect(adjustPointsSchema.safeParse({ points: 0, note: 'x', pin: '1234' }).success).toBe(false);
    expect(
      adjustPointsSchema.safeParse({ points: -50, note: 'Correction', pin: '1234' }).success,
    ).toBe(true);
  });
});
