import { type Prisma, prisma } from '@abaya/db';
import {
  type AdminBundle,
  type DiscountType,
  type createBundleSchema,
  type updateBundleSchema,
} from '@abaya/shared';
import type { z } from 'zod';
import { pickChanged, recordAudit, type Actor } from '../../lib/audit';
import { HttpError } from '../../lib/http-error';
import { bundleInclude, toAdminBundle } from './bundle.mapper';

type Tx = Prisma.TransactionClient;
type Piece = { productId: string; quantity: number };

export async function listBundles(): Promise<AdminBundle[]> {
  const bundles = await prisma.bundle.findMany({
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    include: bundleInclude,
  });
  return bundles.map(toAdminBundle);
}

export async function getBundle(id: string): Promise<AdminBundle> {
  const bundle = await prisma.bundle.findUnique({ where: { id }, include: bundleInclude });
  if (!bundle) throw HttpError.notFound('Bundle not found');
  return toAdminBundle(bundle);
}

export function createBundle(
  input: z.infer<typeof createBundleSchema>,
  actor: Actor,
): Promise<AdminBundle> {
  return prisma.$transaction(async (tx) => {
    const { items, ...fields } = input;
    await checkDiscount(tx, fields.discountType, fields.discountValue, items);
    const bundle = await tx.bundle.create({
      data: { ...fields, items: { create: items } },
      include: bundleInclude,
    });
    await recordAudit(tx, actor, {
      action: 'bundle.create',
      entity: 'bundle',
      entityId: bundle.id,
      after: { ...fields, items },
    });
    return toAdminBundle(bundle);
  });
}

export function updateBundle(
  id: string,
  changes: z.infer<typeof updateBundleSchema>,
  actor: Actor,
): Promise<AdminBundle> {
  return prisma.$transaction(async (tx) => {
    const before = await requireBundle(tx, id);
    const { items, ...fields } = changes;
    // Type and value are checked together, whichever of them this change sets.
    await checkDiscount(
      tx,
      fields.discountType ?? before.discountType,
      fields.discountValue ?? before.discountValue,
      items ?? before.items,
    );
    // The products are replaced as a whole: what isn't sent is removed.
    if (items) await tx.bundleItem.deleteMany({ where: { bundleId: id } });
    const bundle = await tx.bundle.update({
      where: { id },
      data: { ...fields, ...(items && { items: { create: items } }) },
      include: bundleInclude,
    });
    await recordAudit(tx, actor, {
      action: 'bundle.update',
      entity: 'bundle',
      entityId: id,
      before: { ...pickChanged(before, fields), ...(items && { items: before.items }) },
      after: { ...fields, ...(items && { items }) },
    });
    return toAdminBundle(bundle);
  });
}

export function deleteBundle(id: string, actor: Actor): Promise<void> {
  return prisma.$transaction(async (tx) => {
    const { items, ...bundle } = await requireBundle(tx, id);
    await tx.bundle.delete({ where: { id } });
    await recordAudit(tx, actor, {
      action: 'bundle.delete',
      entity: 'bundle',
      entityId: id,
      before: { ...bundle, items },
    });
  });
}

/** The bundle as saved, with its products as just an id and a quantity. */
async function requireBundle(tx: Tx, id: string) {
  const bundle = await tx.bundle.findUnique({
    where: { id },
    omit: { createdAt: true, updatedAt: true },
    include: { items: { select: { productId: true, quantity: true } } },
  });
  if (!bundle) throw HttpError.notFound('Bundle not found');
  return bundle;
}

/**
 * Every product must exist, and the discount must leave something to pay: a percentage up to
 * 100, or a fixed amount below what the pieces cost together. (The request schema can only
 * check a percentage when the same request sets both type and value.)
 */
async function checkDiscount(
  tx: Tx,
  type: DiscountType,
  value: number,
  pieces: readonly Piece[],
): Promise<void> {
  const ids = pieces.map((piece) => piece.productId);
  const products = await tx.product.findMany({
    where: { id: { in: ids } },
    select: { id: true, basePrice: true },
  });
  if (products.length !== new Set(ids).size) throw HttpError.badRequest('A product was not found');

  if (type === 'PERCENTAGE') {
    if (value > 100) throw HttpError.badRequest('A percentage is at most 100');
    return;
  }
  const price = new Map(products.map((product) => [product.id, product.basePrice]));
  const subtotal = pieces.reduce((sum, p) => sum + (price.get(p.productId) ?? 0) * p.quantity, 0);
  if (value >= subtotal) {
    throw HttpError.badRequest('The discount must be less than the pieces cost together', {
      subtotal,
    });
  }
}
