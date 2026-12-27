import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpError } from '../../lib/http-error';
import * as holds from './cart.holds';
import { addItem, updateItem } from './cart.service';

// SEC-01: guest carts don't hold stock, so nobody can make the shop look sold out with
// throwaway carts. Customers still get their hold. The service runs against a stand-in
// transaction and the stock functions are mocked: no database.
vi.mock('./cart.holds', () => ({
  reserve: vi.fn(),
  release: vi.fn(),
  isFree: vi.fn(),
  refreshCart: vi.fn(),
  endExpiredHoldsOn: vi.fn(),
}));

const db = vi.hoisted(() => {
  const tx = {
    variant: { findFirst: vi.fn() },
    cart: { findUnique: vi.fn(), create: vi.fn(), upsert: vi.fn(), updateMany: vi.fn() },
    cartItem: { findUnique: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
    storeConfig: { findUnique: vi.fn() },
    inventory: { findMany: vi.fn() },
    $queryRaw: vi.fn(),
  };
  return {
    tx,
    prisma: { ...tx, $transaction: (run: (t: typeof tx) => Promise<unknown>) => run(tx) },
  };
});
vi.mock('@abaya/db', () => ({ prisma: db.prisma }));

const { tx } = db;
const CART_ID = '7d0f3c52-6a0b-4b58-9a3e-00000000c001';
const ITEM_ID = '7d0f3c52-6a0b-4b58-9a3e-00000000c002';
const VARIANT_ID = '7d0f3c52-6a0b-4b58-9a3e-00000000c003';
const USER = { userId: '7d0f3c52-6a0b-4b58-9a3e-00000000c004' };
const GUEST = { sessionId: 's'.repeat(43) };

const savedHold = () => {
  const call = tx.cartItem.create.mock.calls[0] ?? tx.cartItem.update.mock.calls[0];
  return (call?.[0] as { data: { holdExpiresAt: Date | null } } | undefined)?.data.holdExpiresAt;
};

const codeOf = async (attempt: Promise<unknown>) => {
  try {
    await attempt;
    return 'OK';
  } catch (err) {
    return err instanceof HttpError ? err.code : 'UNEXPECTED';
  }
};

beforeEach(() => {
  vi.clearAllMocks();
  tx.variant.findFirst.mockResolvedValue({ id: VARIANT_ID });
  // An existing cart, empty unless a test puts an item in it.
  tx.cart.findUnique.mockImplementation(({ include }: { include?: unknown }) =>
    Promise.resolve(include ? null : { id: CART_ID }),
  );
  tx.cart.updateMany.mockResolvedValue({ count: 1 });
  tx.cartItem.findUnique.mockResolvedValue(null);
  tx.storeConfig.findUnique.mockResolvedValue({ cartHoldMinutes: 15 });
  tx.inventory.findMany.mockResolvedValue([{ quantity: 10, reservedQuantity: 10 }]);
  tx.$queryRaw.mockResolvedValue([]);
  vi.mocked(holds.reserve).mockResolvedValue(true);
  vi.mocked(holds.isFree).mockResolvedValue(true);
});

describe('adding to a cart', () => {
  it('holds the stock for a signed-in customer', async () => {
    expect(await codeOf(addItem(USER, VARIANT_ID, 2))).toBe('OK');
    expect(holds.reserve).toHaveBeenCalledWith(tx, VARIANT_ID, 2);
    expect(savedHold()).toBeInstanceOf(Date);
  });

  it('does not hold stock for a guest', async () => {
    expect(await codeOf(addItem(GUEST, VARIANT_ID, 10))).toBe('OK');
    expect(holds.reserve).not.toHaveBeenCalled();
    expect(savedHold()).toBeNull();
  });

  it('still refuses a guest more than is free', async () => {
    vi.mocked(holds.isFree).mockResolvedValue(false);
    expect(await codeOf(addItem(GUEST, VARIANT_ID, 3))).toBe('OUT_OF_STOCK');
    expect(holds.isFree).toHaveBeenCalledWith(tx, VARIANT_ID, 3);
    expect(tx.cartItem.create).not.toHaveBeenCalled();
  });

  it('gives back the hold a guest item had from before', async () => {
    tx.cartItem.findUnique.mockResolvedValue({
      id: ITEM_ID,
      quantity: 2,
      holdExpiresAt: new Date(Date.now() + 60_000),
    });
    expect(await codeOf(addItem(GUEST, VARIANT_ID, 1))).toBe('OK');
    expect(holds.release).toHaveBeenCalledWith(tx, VARIANT_ID, 2);
    expect(holds.isFree).toHaveBeenCalledWith(tx, VARIANT_ID, 3);
    expect(savedHold()).toBeNull();
  });
});

describe('changing the quantity', () => {
  const inCart = (quantity: number, holdExpiresAt: Date | null) => {
    const item = { id: ITEM_ID, cartId: CART_ID, variantId: VARIANT_ID, quantity, holdExpiresAt };
    tx.cartItem.findFirst.mockResolvedValue(item);
  };

  it('holds the extra units for a customer', async () => {
    inCart(1, new Date(Date.now() + 60_000));
    expect(await codeOf(updateItem(USER, ITEM_ID, 3))).toBe('OK');
    expect(holds.reserve).toHaveBeenCalledWith(tx, VARIANT_ID, 2);
    expect(savedHold()).toBeInstanceOf(Date);
  });

  it('does not hold stock for a guest, and checks what is free', async () => {
    inCart(1, null);
    expect(await codeOf(updateItem(GUEST, ITEM_ID, 3))).toBe('OK');
    expect(holds.reserve).not.toHaveBeenCalled();
    expect(holds.isFree).toHaveBeenCalledWith(tx, VARIANT_ID, 3);
    expect(savedHold()).toBeNull();
  });

  it('lets a guest lower the quantity even when stock is short', async () => {
    inCart(3, null);
    vi.mocked(holds.isFree).mockResolvedValue(false);
    expect(await codeOf(updateItem(GUEST, ITEM_ID, 1))).toBe('OK');
    expect(savedHold()).toBeNull();
  });
});
