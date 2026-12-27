import { describe, expect, it } from 'vitest';
import { toAdminBundle, toBundle } from './bundle.mapper';

type Row = Parameters<typeof toBundle>[0];

const product = (n: number, over: Record<string, unknown> = {}) => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  slug: `piece-${n}`,
  nameEn: `Piece ${String.fromCharCode(64 + n)}`,
  nameAr: `قطعة ${n}`,
  descriptionEn: '',
  descriptionAr: '',
  categoryId: '00000000-0000-4000-8000-0000000000aa',
  basePrice: 10_000,
  isActive: true,
  createdAt: new Date('2026-12-01T00:00:00Z'),
  updatedAt: new Date('2026-12-01T00:00:00Z'),
  images: [],
  variants: [{ isActive: true, inventory: [{ quantity: 5, reservedQuantity: 1 }] }],
  ...over,
});

const item = (n: number, quantity: number, over: Record<string, unknown> = {}) => ({
  id: `10000000-0000-4000-8000-00000000000${n}`,
  bundleId: 'b',
  productId: `00000000-0000-4000-8000-00000000000${n}`,
  quantity,
  product: product(n, over),
});

const row = (items: ReturnType<typeof item>[], over: Record<string, unknown> = {}): Row =>
  ({
    id: '20000000-0000-4000-8000-000000000001',
    slug: 'eid-set',
    nameEn: 'Eid set',
    nameAr: 'طقم العيد',
    discountType: 'PERCENTAGE',
    discountValue: 10,
    isActive: true,
    createdAt: new Date('2026-12-10T08:00:00Z'),
    updatedAt: new Date('2026-12-11T08:00:00Z'),
    items,
    ...over,
  }) as unknown as Row;

describe('toBundle', () => {
  it('prices the pieces and takes the discount off', () => {
    const bundle = toBundle(row([item(1, 1), item(2, 2, { basePrice: 5_000 })]));
    expect(bundle).toMatchObject({ subtotal: 20_000, discount: 2_000, total: 18_000 });
  });

  it('takes a fixed amount off', () => {
    const bundle = toBundle(
      row([item(1, 1), item(2, 1)], { discountType: 'FIXED', discountValue: 3_000 }),
    );
    expect(bundle).toMatchObject({ subtotal: 20_000, discount: 3_000, total: 17_000 });
  });

  it('lists the pieces by product name, whatever order the database gave', () => {
    const bundle = toBundle(row([item(3, 1), item(1, 1), item(2, 1)]));
    expect(bundle.items.map((i) => i.product.nameEn)).toEqual(['Piece A', 'Piece B', 'Piece C']);
  });

  it('carries each piece as a product card, with how many', () => {
    const [first] = toBundle(row([item(1, 3), item(2, 1)])).items;
    expect(first).toMatchObject({ quantity: 3, product: { slug: 'piece-1', basePrice: 10_000 } });
    expect(first).not.toHaveProperty('productIsActive');
  });

  it('says whether every piece has something in stock', () => {
    expect(toBundle(row([item(1, 1), item(2, 1)])).inStock).toBe(true);
    const soldOut = [{ isActive: true, inventory: [{ quantity: 2, reservedQuantity: 2 }] }];
    expect(toBundle(row([item(1, 1), item(2, 1, { variants: soldOut })])).inStock).toBe(false);
  });
});

describe('toAdminBundle', () => {
  it('adds what the admin needs', () => {
    const bundle = toAdminBundle(row([item(1, 1), item(2, 1)], { isActive: false }));
    expect(bundle).toMatchObject({
      isActive: false,
      isVisible: false,
      createdAt: '2026-12-10T08:00:00.000Z',
      updatedAt: '2026-12-11T08:00:00.000Z',
    });
    expect(bundle.items.every((i) => i.productIsActive)).toBe(true);
  });

  it('is visible only when the bundle and every product in it are on', () => {
    expect(toAdminBundle(row([item(1, 1), item(2, 1)])).isVisible).toBe(true);
    const hidden = toAdminBundle(row([item(1, 1), item(2, 1, { isActive: false })]));
    expect(hidden.isVisible).toBe(false);
    expect(hidden.items.map((i) => i.productIsActive)).toEqual([true, false]);
  });
});
