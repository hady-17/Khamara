import { beforeEach, describe, expect, it, vi } from 'vitest';
import { products } from '../mocks/products';

// On mock data the cart lives in this browser. The flag is read when the store is loaded.
vi.stubEnv('NEXT_PUBLIC_USE_MOCK', 'true');
const { countItems, subtotalOf, useCartStore } = await import('../stores/cartStore');

const product = products.find((p) => p.slug === 'ivory-panel-abaya')!;
const size = (s: string) => product.variants.find((v) => v.size === s)!;
const cart = () => useCartStore.getState();

describe('cart on mock data', () => {
  beforeEach(() => cart().clear());

  it('merges repeat adds and stops at the stock limit', async () => {
    for (let i = 0; i < 4; i++) await cart().add(product, size('56')); // 2 in stock
    expect(cart().lines).toHaveLength(1);
    expect(countItems(cart().lines)).toBe(2);
    expect(subtotalOf(cart().lines)).toBe(2 * 9500);
  });

  it('does not add a sold-out size, and says so', async () => {
    expect(await cart().add(product, size('58'))).toEqual({ ok: false, code: 'OUT_OF_STOCK' });
    expect(cart().lines).toEqual([]);
  });

  it('keeps quantities between 1 and the limit', async () => {
    await cart().add(product, size('52')); // 6 in stock
    await cart().setQuantity(size('52').id, 99);
    expect(countItems(cart().lines)).toBe(6);
    await cart().setQuantity(size('52').id, 0);
    expect(countItems(cart().lines)).toBe(1);
  });

  it('is ready at once: there is no server to wait for', () => {
    expect(cart().ready).toBe(true);
  });
});
