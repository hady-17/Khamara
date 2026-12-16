import { describe, expect, it } from 'vitest';
import { updateInventorySchema } from '../index';

describe('updateInventorySchema', () => {
  it.each([{ adjustment: -3, reason: 'Damaged' }, { adjustment: 5 }, { quantity: 0 }])(
    'accepts %j',
    (body) => {
      expect(updateInventorySchema.parse(body)).toEqual(body);
    },
  );

  it.each([
    {},
    { reason: 'x' },
    { adjustment: 1, quantity: 1 },
    { adjustment: 0 },
    { quantity: -1 },
    { adjustment: 1.5 },
    { quantity: 1_000_001 },
  ])('rejects %j', (body) => {
    expect(updateInventorySchema.safeParse(body).success).toBe(false);
  });
});
