import { describe, expect, it } from 'vitest';
import { bundlePricing } from '../constants/bundle-pricing';
import { createBundleSchema, updateBundleSchema } from '../schemas/bundle.schema';

const a = '3f2b8c1e-7d4a-4b6e-9c2d-1a5e8f7b6c3d';
const b = '9a1d4c7e-2b3f-4e5a-8c6d-0f1e2d3c4b5a';
const c = '5c0e7a9b-1d2f-4a3b-8e4c-6d7f8a9b0c1d';

describe('bundlePricing', () => {
  const items = [
    { price: 12_000, quantity: 1 },
    { price: 4_500, quantity: 2 },
  ];

  it('adds up each price times its quantity', () => {
    expect(bundlePricing(items, 'FIXED', 1_000).subtotal).toBe(21_000);
  });

  it('takes a percentage off the subtotal', () => {
    expect(bundlePricing(items, 'PERCENTAGE', 10)).toEqual({
      subtotal: 21_000,
      discount: 2_100,
      total: 18_900,
    });
  });

  it('rounds a percentage to the nearest unit', () => {
    // 10% of 12_345 is 1_234.5
    expect(bundlePricing([{ price: 12_345, quantity: 1 }], 'PERCENTAGE', 10).discount).toBe(1_235);
    expect(bundlePricing([{ price: 12_344, quantity: 1 }], 'PERCENTAGE', 10).discount).toBe(1_234);
  });

  it('takes a fixed amount off', () => {
    expect(bundlePricing(items, 'FIXED', 3_000)).toEqual({
      subtotal: 21_000,
      discount: 3_000,
      total: 18_000,
    });
  });

  it('never takes off more than the pieces cost, if a price dropped since', () => {
    expect(bundlePricing([{ price: 500, quantity: 1 }], 'FIXED', 3_000)).toEqual({
      subtotal: 500,
      discount: 500,
      total: 0,
    });
  });

  it('has nothing to take off with no items', () => {
    expect(bundlePricing([], 'PERCENTAGE', 20)).toEqual({ subtotal: 0, discount: 0, total: 0 });
  });
});

describe('bundle inputs', () => {
  const base = {
    slug: 'eid-set',
    nameEn: 'Eid set',
    nameAr: 'طقم العيد',
    discountType: 'PERCENTAGE' as const,
    discountValue: 15,
    items: [{ productId: a }, { productId: b, quantity: 2 }],
  };

  it('accepts two products, a missing quantity meaning one, and is on by default', () => {
    const result = createBundleSchema.parse(base);
    expect(result.items[0]?.quantity).toBe(1);
    expect(result.isActive).toBe(true);
  });

  it('needs at least two different products', () => {
    expect(createBundleSchema.safeParse({ ...base, items: [{ productId: a }] }).success).toBe(
      false,
    );
    expect(
      createBundleSchema.safeParse({ ...base, items: [{ productId: a }, { productId: a }] })
        .success,
    ).toBe(false);
  });

  it('keeps the quantities sensible', () => {
    const many = [{ productId: a, quantity: 11 }, { productId: b }];
    expect(createBundleSchema.safeParse({ ...base, items: many }).success).toBe(false);
    const none = [{ productId: a, quantity: 0 }, { productId: b }];
    expect(createBundleSchema.safeParse({ ...base, items: none }).success).toBe(false);
  });

  it('holds a percentage to 100 and a discount above 0', () => {
    expect(createBundleSchema.safeParse({ ...base, discountValue: 101 }).success).toBe(false);
    expect(createBundleSchema.safeParse({ ...base, discountValue: 100 }).success).toBe(true);
    expect(createBundleSchema.safeParse({ ...base, discountValue: 0 }).success).toBe(false);
  });

  it('allows a fixed discount above 100', () => {
    const fixed = { ...base, discountType: 'FIXED' as const, discountValue: 2_500 };
    expect(createBundleSchema.safeParse(fixed).success).toBe(true);
  });

  it('updates one field at a time, and refuses an empty change', () => {
    expect(updateBundleSchema.safeParse({ nameEn: 'New name' }).success).toBe(true);
    expect(updateBundleSchema.safeParse({}).success).toBe(false);
  });

  it('checks an update that changes the type and the value together', () => {
    expect(
      updateBundleSchema.safeParse({ discountType: 'PERCENTAGE', discountValue: 150 }).success,
    ).toBe(false);
    // The value alone can't be checked here: it depends on the type already saved.
    expect(updateBundleSchema.safeParse({ discountValue: 150 }).success).toBe(true);
  });

  it('replaces the products as a whole, still two or more and each once', () => {
    expect(
      updateBundleSchema.safeParse({ items: [{ productId: a }, { productId: c }] }).success,
    ).toBe(true);
    expect(updateBundleSchema.safeParse({ items: [{ productId: a }] }).success).toBe(false);
    expect(
      updateBundleSchema.safeParse({ items: [{ productId: a }, { productId: a }] }).success,
    ).toBe(false);
  });
});
