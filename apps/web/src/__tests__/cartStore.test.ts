import { beforeEach, describe, expect, it } from 'vitest';
import { products } from '../mocks/products';
import { countItems, subtotalOf, useCartStore } from '../stores/cartStore';

const product = products.find((p) => p.slug === 'ivory-panel-abaya')!;
const size = (s: string) => product.variants.find((v) => v.size === s)!;
const cart = () => useCartStore.getState();

describe('cart', () => {
  beforeEach(() => cart().clear());

  it('merges repeat adds and stops at the stock limit', () => {
    for (let i = 0; i < 4; i++) cart().add(product, size('56')); // 2 in stock
    expect(cart().lines).toHaveLength(1);
    expect(countItems(cart().lines)).toBe(2);
    expect(subtotalOf(cart().lines)).toBe(2 * 9500);
  });

  it('does not add a sold-out size', () => {
    cart().add(product, size('58'));
    expect(cart().lines).toEqual([]);
  });

  it('keeps quantities between 1 and the limit', () => {
    cart().add(product, size('52')); // 6 in stock
    cart().setQuantity(size('52').id, 99);
    expect(countItems(cart().lines)).toBe(6);
    cart().setQuantity(size('52').id, 0);
    expect(countItems(cart().lines)).toBe(1);
  });
});
