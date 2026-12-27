import { bundlePricing } from '@abaya/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bundles, createBundle, deleteBundle, listBundles, updateBundle } from '../mocks/bundles';
import { products } from '../mocks/products';

// The mock admin keeps its data in localStorage, which Node doesn't have.
beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  });
});

const id = (slug: string) => products.find((p) => p.slug === slug)!.id;
const price = (slug: string) => products.find((p) => p.slug === slug)!.basePrice;
// Well-formed, but there is no such product: the schema accepts it, and the check refuses it.
const GONE = '00000000-0000-4000-8000-0000000000ff';
const status = (code: number) => expect.objectContaining({ status: code }) as Error;

const hijab = { productId: id('chiffon-hijab'), quantity: 1 };
const crepe = { productId: id('classic-crepe-abaya'), quantity: 1 };
const satin = { productId: id('navy-satin-abaya'), quantity: 2 };
const base = {
  slug: 'weekend-set',
  nameEn: 'Weekend set',
  nameAr: 'طقم نهاية الأسبوع',
  discountType: 'PERCENTAGE' as const,
  discountValue: 15,
  isActive: true,
  items: [crepe, hijab],
};

describe('the bundles the shop shows', () => {
  it('has some, each of at least two products', () => {
    expect(bundles.length).toBeGreaterThan(0);
    for (const bundle of bundles) expect(bundle.items.length).toBeGreaterThanOrEqual(2);
  });

  it('prices each from its products and takes the discount off', () => {
    for (const bundle of bundles) {
      const pricing = bundlePricing(
        bundle.items.map(({ quantity, product }) => ({ quantity, price: product.basePrice })),
        bundle.discountType,
        bundle.discountValue,
      );
      expect(bundle).toMatchObject(pricing);
      expect(bundle.total).toBeLessThan(bundle.subtotal);
    }
  });

  it('lists the pieces by product name, as the API does', () => {
    for (const { items } of bundles) {
      const names = items.map((i) => i.product.nameEn);
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    }
  });

  it('carries nothing that only the admin should see', () => {
    for (const bundle of bundles) {
      expect(bundle).not.toHaveProperty('isActive');
      expect(bundle).not.toHaveProperty('createdAt');
    }
  });
});

describe('the admin list', () => {
  it('starts with the same bundles the shop shows, all switched on', () => {
    const list = listBundles();
    expect(list.map((b) => b.id).sort()).toEqual(bundles.map((b) => b.id).sort());
    expect(list.every((b) => b.isActive && b.isVisible)).toBe(true);
  });

  it('puts a new bundle first, priced from today’s prices', () => {
    createBundle(base);
    const [first] = listBundles();
    expect(first).toMatchObject({ slug: 'weekend-set', isActive: true, isVisible: true });
    const together = price('classic-crepe-abaya') + price('chiffon-hijab');
    expect(first?.subtotal).toBe(together);
    expect(first?.discount).toBe(Math.round(together * 0.15));
  });

  it('keeps a switched-off bundle in the list, but not visible', () => {
    createBundle(base);
    const created = listBundles()[0]!;
    updateBundle(created.id, { isActive: false });
    expect(listBundles().find((b) => b.id === created.id)).toMatchObject({
      isActive: false,
      isVisible: false,
    });
  });
});

describe('adding a bundle', () => {
  it('refuses a product that does not exist', () => {
    const missing = { ...base, items: [crepe, { productId: GONE, quantity: 1 }] };
    expect(() => createBundle(missing)).toThrow(status(400));
  });

  it('refuses a fixed discount as big as the pieces cost, or bigger', () => {
    const together = price('classic-crepe-abaya') + price('chiffon-hijab');
    const fixed = { ...base, discountType: 'FIXED' as const };
    expect(() => createBundle({ ...fixed, discountValue: together })).toThrow(status(400));
    createBundle({ ...fixed, discountValue: together - 1 });
    expect(listBundles()[0]?.total).toBe(1);
  });

  it('refuses an address another bundle uses', () => {
    createBundle(base);
    expect(() => createBundle(base)).toThrow(status(409));
  });

  it('refuses what the shared rules refuse', () => {
    expect(() => createBundle({ ...base, items: [crepe] })).toThrow();
    expect(() => createBundle({ ...base, items: [crepe, crepe] })).toThrow();
    expect(() => createBundle({ ...base, discountValue: 101 })).toThrow();
  });

  it('saves nothing when it refuses', () => {
    const before = listBundles().length;
    expect(() =>
      createBundle({ ...base, items: [crepe, { productId: GONE, quantity: 1 }] }),
    ).toThrow();
    expect(listBundles()).toHaveLength(before);
  });
});

describe('changing a bundle', () => {
  const first = () => listBundles()[0]!;

  it('changes only what was sent', () => {
    const { id: bundleId, nameAr, items } = first();
    updateBundle(bundleId, { nameEn: 'Renamed' });
    expect(listBundles().find((b) => b.id === bundleId)).toMatchObject({
      nameEn: 'Renamed',
      nameAr,
    });
    expect(listBundles().find((b) => b.id === bundleId)?.items).toHaveLength(items.length);
  });

  it('replaces the products as a whole', () => {
    const { id: bundleId } = first();
    updateBundle(bundleId, { items: [hijab, satin] });
    const changed = listBundles().find((b) => b.id === bundleId)!;
    expect(changed.items.map((i) => [i.product.slug, i.quantity]).sort()).toEqual([
      ['chiffon-hijab', 1],
      ['navy-satin-abaya', 2],
    ]);
  });

  it('may keep its own address, but not take another bundle’s', () => {
    const [one, two] = listBundles();
    updateBundle(one!.id, { slug: one!.slug });
    expect(() => updateBundle(one!.id, { slug: two!.slug })).toThrow(status(409));
  });

  it('checks the discount against the type already saved', () => {
    const percent = listBundles().find((b) => b.discountType === 'PERCENTAGE')!;
    expect(() => updateBundle(percent.id, { discountValue: 150 })).toThrow(status(400));
    const fixed = listBundles().find((b) => b.discountType === 'FIXED')!;
    expect(() => updateBundle(fixed.id, { discountValue: 1_000_000 })).toThrow(status(400));
  });

  it('does not find an id that is not there', () => {
    expect(() => updateBundle('nope', { nameEn: 'x' })).toThrow(status(404));
  });
});

describe('deleting a bundle', () => {
  it('removes it from the list', () => {
    const [victim] = listBundles();
    deleteBundle(victim!.id);
    expect(listBundles().some((b) => b.id === victim!.id)).toBe(false);
  });

  it('does not find an id that is not there', () => {
    expect(() => deleteBundle('nope')).toThrow(status(404));
  });
});
