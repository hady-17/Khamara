import { describe, expect, it } from 'vitest';
import {
  updateAddressSchema,
  updateCategorySchema,
  updateProductImageSchema,
  updateProductSchema,
  updateVariantSchema,
} from '../index';

describe('update schemas', () => {
  it('never fill in fields that were left out', () => {
    expect(updateProductSchema.parse({ nameEn: 'New' })).toEqual({ nameEn: 'New' });
    expect(updateCategorySchema.parse({ nameEn: 'New' })).toEqual({ nameEn: 'New' });
    expect(updateVariantSchema.parse({ sku: 'A' })).toEqual({ sku: 'A' });
    expect(updateProductImageSchema.parse({ sortOrder: 2 })).toEqual({ sortOrder: 2 });
    expect(updateAddressSchema.parse({ city: 'Tyre' })).toEqual({ city: 'Tyre' });
  });

  it('still validate, and allow clearing nullable fields', () => {
    expect(updateProductSchema.safeParse({ basePrice: -1 }).success).toBe(false);
    expect(updateVariantSchema.parse({ priceOverride: null })).toEqual({ priceOverride: null });
    expect(updateCategorySchema.parse({ parentId: null })).toEqual({ parentId: null });
  });

  it('reject an empty or unrecognised body', () => {
    expect(updateProductSchema.safeParse({}).success).toBe(false);
    expect(updateProductSchema.safeParse({ nope: 1 }).success).toBe(false);
  });
});
