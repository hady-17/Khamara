import { productListQuerySchema, type ProductListQuery } from '@abaya/shared';
import { describe, expect, it } from 'vitest';
import { filterHref, parseFilters } from '../lib/catalog';
import ar from '../messages/ar.json';
import en from '../messages/en.json';
import { createOrder, listProducts, searchProducts } from '../mocks';
import { products } from '../mocks/products';

const list = (query: Partial<Record<keyof ProductListQuery, string>> = {}) =>
  listProducts(productListQuerySchema.parse(query)).data.map((p) => p.slug);
const search = (q: string) => searchProducts({ q, page: 1, pageSize: 24 }).data.map((p) => p.slug);

describe('listing filters', () => {
  it('drops invalid values and keeps the valid ones', () => {
    const { filters } = parseFilters({ size: '54', sort: 'bad', page: 'x' }, 'en');
    expect(filters).toEqual({ size: '54' });
  });

  it('goes back to page 1 when a filter changes', () => {
    expect(filterHref({ size: '54', page: '3' }, { color: 'Navy' })).toBe(
      '/products?size=54&color=Navy',
    );
  });

  it('includes nested categories', () => {
    expect(list({ category: 'abayas' })).toContain('classic-crepe-abaya');
    expect(list({ category: 'abayas' })).not.toContain('chiffon-hijab');
  });

  it('needs one variant to match every filter at once', () => {
    // Comes in 58 and has stock, but not in 58.
    expect(list({ size: '58' })).toContain('ivory-panel-abaya');
    expect(list({ size: '58', inStock: 'true' })).not.toContain('ivory-panel-abaya');
  });
});

describe('search', () => {
  it('ignores Arabic spelling differences', () => {
    expect(search('عبايه زمرديه')).toEqual(['emerald-tiered-abaya']);
  });
});

describe('mock checkout', () => {
  const input = {
    shippingZoneId: 'a0000000-0000-4000-8000-000000000001',
    sessionId: 'test',
    contact: { fullName: 'Sara', phone: '03 123 456' },
    address: { line1: 'Sassine', city: 'Achrafieh', region: 'Beirut' as const },
  };
  const navy58 = products
    .find((p) => p.slug === 'navy-satin-abaya')!
    .variants.find((v) => v.size === '58')!;

  it('charges the size price plus delivery', () => {
    const order = createOrder(input, [{ variantId: navy58.id, quantity: 2 }]);
    expect(order.total).toBe(12800 * 2 + 300);
  });

  it('refuses more than is in stock', () => {
    expect(() => createOrder(input, [{ variantId: navy58.id, quantity: 5 }])).toThrow();
  });
});

describe('translations', () => {
  const keys = (value: object, prefix = ''): string[] =>
    Object.entries(value).flatMap(([k, v]) =>
      typeof v === 'object' ? keys(v as object, `${prefix}${k}.`) : [`${prefix}${k}`],
    );
  it('has the same keys in both languages', () => {
    expect(keys(ar).sort()).toEqual(keys(en).sort());
  });
});
