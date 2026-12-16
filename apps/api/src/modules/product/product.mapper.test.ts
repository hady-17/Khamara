import { describe, expect, it } from 'vitest';
import { availableQuantity } from './product.mapper';

describe('availableQuantity', () => {
  it('subtracts reservations and sums warehouses', () => {
    expect(
      availableQuantity([
        { quantity: 10, reservedQuantity: 4 },
        { quantity: 3, reservedQuantity: 0 },
      ]),
    ).toBe(9);
  });

  it('never counts an over-reserved warehouse as negative', () => {
    expect(
      availableQuantity([
        { quantity: 2, reservedQuantity: 5 },
        { quantity: 1, reservedQuantity: 0 },
      ]),
    ).toBe(1);
    expect(availableQuantity([])).toBe(0);
  });
});
