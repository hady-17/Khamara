import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpError } from '../../lib/http-error';
import type * as AuditModule from '../../lib/audit';
import { recordAudit } from '../../lib/audit';
import { createBundle, deleteBundle, updateBundle } from './bundle.admin.service';

// The service is all rules around a few queries, so the database is a stand-in that records
// what was asked of it. Prices below are in cents.
const tx = vi.hoisted(() => ({
  product: { findMany: vi.fn() },
  bundle: { create: vi.fn(), update: vi.fn(), delete: vi.fn(), findUnique: vi.fn() },
  bundleItem: { deleteMany: vi.fn() },
}));
vi.mock('@abaya/db', () => ({
  prisma: { $transaction: (fn: (t: typeof tx) => unknown) => fn(tx) },
}));
vi.mock('../../lib/audit', async (importOriginal) => ({
  ...(await importOriginal<typeof AuditModule>()),
  recordAudit: vi.fn(),
}));
vi.mock('./bundle.mapper', () => ({ bundleInclude: {}, toAdminBundle: (row: unknown) => row }));

const actor = { adminId: 'admin-1', ip: null, userAgent: null, requestId: 'req-1' };
const A = '3f2b8c1e-7d4a-4b6e-9c2d-1a5e8f7b6c3d';
const B = '9a1d4c7e-2b3f-4e5a-8c6d-0f1e2d3c4b5a';
const C = '5c0e7a9b-1d2f-4a3b-8e4c-6d7f8a9b0c1d';
const products = [
  { id: A, basePrice: 10_000 },
  { id: B, basePrice: 5_000 },
  { id: C, basePrice: 2_000 },
];
const input = {
  slug: 'eid-set',
  nameEn: 'Eid set',
  nameAr: 'طقم العيد',
  discountType: 'PERCENTAGE' as const,
  discountValue: 10,
  isActive: true,
  items: [
    { productId: A, quantity: 1 },
    { productId: B, quantity: 2 },
  ],
};
const saved = {
  id: 'bundle-1',
  slug: 'eid-set',
  nameEn: 'Eid set',
  nameAr: 'طقم العيد',
  discountType: 'PERCENTAGE',
  discountValue: 10,
  isActive: true,
  items: input.items,
};

beforeEach(() => {
  vi.resetAllMocks();
  tx.product.findMany.mockImplementation(({ where }: { where: { id: { in: string[] } } }) =>
    Promise.resolve(products.filter((p) => where.id.in.includes(p.id))),
  );
  tx.bundle.create.mockResolvedValue(saved);
  tx.bundle.update.mockResolvedValue(saved);
  tx.bundle.findUnique.mockResolvedValue(saved);
});

const refusal = (message: string) => expect.objectContaining({ status: 400, message }) as HttpError;

describe('createBundle', () => {
  it('saves the bundle with its products, and records it', async () => {
    await createBundle(input, actor);
    expect(tx.bundle.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          slug: 'eid-set',
          discountType: 'PERCENTAGE',
          items: { create: input.items },
        }) as unknown,
      }),
    );
    expect(recordAudit).toHaveBeenCalledWith(
      tx,
      actor,
      expect.objectContaining({ action: 'bundle.create', entity: 'bundle', entityId: 'bundle-1' }),
    );
  });

  it('refuses a product that does not exist, and saves nothing', async () => {
    const missing = { ...input, items: [...input.items, { productId: 'nope', quantity: 1 }] };
    await expect(createBundle(missing, actor)).rejects.toEqual(refusal('A product was not found'));
    expect(tx.bundle.create).not.toHaveBeenCalled();
  });

  it('refuses a fixed discount that is as much as the pieces cost, or more', async () => {
    // 10_000 + 2 × 5_000 = 20_000
    const fixed = { ...input, discountType: 'FIXED' as const };
    await expect(createBundle({ ...fixed, discountValue: 20_000 }, actor)).rejects.toMatchObject({
      status: 400,
      details: { subtotal: 20_000 },
    });
    await expect(createBundle({ ...fixed, discountValue: 25_000 }, actor)).rejects.toBeInstanceOf(
      HttpError,
    );
    expect(tx.bundle.create).not.toHaveBeenCalled();
    await createBundle({ ...fixed, discountValue: 19_999 }, actor);
    expect(tx.bundle.create).toHaveBeenCalledOnce();
  });

  it('allows a percentage up to 100', async () => {
    await createBundle({ ...input, discountValue: 100 }, actor);
    expect(tx.bundle.create).toHaveBeenCalledOnce();
  });
});

describe('updateBundle', () => {
  it('changes only what was sent, and leaves the products alone', async () => {
    await updateBundle('bundle-1', { nameEn: 'Eid gift set' }, actor);
    expect(tx.bundleItem.deleteMany).not.toHaveBeenCalled();
    expect(tx.bundle.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'bundle-1' }, data: { nameEn: 'Eid gift set' } }),
    );
    expect(recordAudit).toHaveBeenCalledWith(
      tx,
      actor,
      expect.objectContaining({
        action: 'bundle.update',
        before: { nameEn: 'Eid set' },
        after: { nameEn: 'Eid gift set' },
      }),
    );
  });

  it('replaces the products as a whole when a list is sent', async () => {
    const items = [
      { productId: A, quantity: 1 },
      { productId: C, quantity: 3 },
    ];
    await updateBundle('bundle-1', { items }, actor);
    expect(tx.bundleItem.deleteMany).toHaveBeenCalledWith({ where: { bundleId: 'bundle-1' } });
    expect(tx.bundle.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { items: { create: items } } }),
    );
    expect(recordAudit).toHaveBeenCalledWith(
      tx,
      actor,
      expect.objectContaining({ before: { items: saved.items }, after: { items } }),
    );
  });

  it('checks a new value against the type already saved', async () => {
    await expect(updateBundle('bundle-1', { discountValue: 150 }, actor)).rejects.toEqual(
      refusal('A percentage is at most 100'),
    );
    expect(tx.bundle.update).not.toHaveBeenCalled();
  });

  it('checks a fixed discount against the products it keeps', async () => {
    tx.bundle.findUnique.mockResolvedValue({
      ...saved,
      discountType: 'FIXED',
      discountValue: 1_000,
    });
    await expect(updateBundle('bundle-1', { discountValue: 20_000 }, actor)).rejects.toMatchObject({
      status: 400,
    });
    // Swapping in cheaper products can push a saved fixed discount over what they cost.
    await expect(
      updateBundle(
        'bundle-1',
        {
          items: [
            { productId: C, quantity: 1 },
            { productId: B, quantity: 1 },
          ],
          discountValue: 7_000,
        },
        actor,
      ),
    ).rejects.toMatchObject({ status: 400 });
    expect(tx.bundle.update).not.toHaveBeenCalled();
  });

  it('is not found for an id that does not exist', async () => {
    tx.bundle.findUnique.mockResolvedValue(null);
    await expect(updateBundle('gone', { nameEn: 'x' }, actor)).rejects.toMatchObject({
      status: 404,
    });
  });
});

describe('deleteBundle', () => {
  it('deletes it and records what it was', async () => {
    await deleteBundle('bundle-1', actor);
    expect(tx.bundle.delete).toHaveBeenCalledWith({ where: { id: 'bundle-1' } });
    expect(recordAudit).toHaveBeenCalledWith(
      tx,
      actor,
      expect.objectContaining({
        action: 'bundle.delete',
        before: expect.objectContaining({ slug: 'eid-set', items: saved.items }) as unknown,
      }),
    );
  });

  it('is not found for an id that does not exist', async () => {
    tx.bundle.findUnique.mockResolvedValue(null);
    await expect(deleteBundle('gone', actor)).rejects.toMatchObject({ status: 404 });
    expect(tx.bundle.delete).not.toHaveBeenCalled();
  });
});
