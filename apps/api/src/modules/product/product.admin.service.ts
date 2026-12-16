import { type Prisma, prisma } from '@abaya/db';
import {
  paginationMeta,
  type AdminProductListQuery,
  type AdminProductSummary,
  type Paginated,
  type ProductDetail,
  type createProductSchema,
  type createVariantSchema,
  type productImageInputSchema,
  type updateProductImageSchema,
  type updateProductSchema,
  type updateVariantSchema,
} from '@abaya/shared';
import type { z } from 'zod';
import { pickChanged, recordAudit, type Actor } from '../../lib/audit';
import { HttpError } from '../../lib/http-error';
import { getCategoryIdsWithin } from '../category/category.service';
import {
  adminDetailInclude,
  summaryInclude,
  toAdminProductSummary,
  toImage,
  toProductDetail,
} from './product.mapper';
import { findAllMatchingIds } from './product.search';

type Tx = Prisma.TransactionClient;

export async function listProducts({
  q,
  category,
  isActive,
  page,
  pageSize,
}: AdminProductListQuery): Promise<Paginated<AdminProductSummary>> {
  const where: Prisma.ProductWhereInput = { isActive };
  if (q) where.id = { in: await findAllMatchingIds(q) };
  if (category) where.categoryId = { in: (await getCategoryIdsWithin(category)) ?? [] };

  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: summaryInclude,
    }),
    prisma.product.count({ where }),
  ]);
  return { data: products.map(toAdminProductSummary), meta: paginationMeta(page, pageSize, total) };
}

export const getProduct = (id: string): Promise<ProductDetail> => loadDetail(prisma, id);

export function createProduct(
  { variants, images, ...fields }: z.infer<typeof createProductSchema>,
  actor: Actor,
): Promise<ProductDetail> {
  return prisma.$transaction(async (tx) => {
    await requireCategory(tx, fields.categoryId);
    const now = Date.now();
    const { id } = await tx.product.create({
      data: {
        ...fields,
        images: { create: images },
        // A millisecond apart, so variants keep the order they were entered in.
        variants: { create: variants.map((v, i) => newVariant(v, new Date(now + i))) },
      },
    });
    await recordAudit(tx, actor, {
      action: 'product.create',
      entity: 'product',
      entityId: id,
      after: { ...fields, variants, images },
    });
    return loadDetail(tx, id);
  });
}

export function updateProduct(
  id: string,
  changes: z.infer<typeof updateProductSchema>,
  actor: Actor,
): Promise<ProductDetail> {
  return changeProduct(id, async (tx) => {
    const before = await tx.product.findUniqueOrThrow({ where: { id } });
    if (changes.categoryId) await requireCategory(tx, changes.categoryId);
    await tx.product.update({ where: { id }, data: changes });
    await recordAudit(tx, actor, {
      action: 'product.update',
      entity: 'product',
      entityId: id,
      before: pickChanged(before, changes),
      after: changes,
    });
  });
}

/** Past orders keep their own copy of what was bought, so they aren't affected. */
export function deleteProduct(id: string, actor: Actor): Promise<void> {
  return prisma.$transaction(async (tx) => {
    const before = await loadDetail(tx, id);
    if (await tx.bundleItem.count({ where: { productId: id } })) {
      throw HttpError.conflict('This product is part of a bundle. Remove it from the bundle first');
    }
    await tx.product.delete({ where: { id } });
    await recordAudit(tx, actor, {
      action: 'product.delete',
      entity: 'product',
      entityId: id,
      before,
    });
  });
}

// ---------- Variants ----------

export function addVariant(
  productId: string,
  input: z.infer<typeof createVariantSchema>,
  actor: Actor,
): Promise<ProductDetail> {
  return changeProduct(productId, async (tx) => {
    const { id } = await tx.variant.create({
      data: { ...newVariant(input, new Date()), product: { connect: { id: productId } } },
    });
    await recordAudit(tx, actor, {
      action: 'variant.create',
      entity: 'variant',
      entityId: id,
      after: { productId, ...input },
    });
  });
}

export function updateVariant(
  productId: string,
  variantId: string,
  changes: z.infer<typeof updateVariantSchema>,
  actor: Actor,
): Promise<ProductDetail> {
  return changeProduct(productId, async (tx) => {
    const before = await requireVariant(tx, productId, variantId);
    await tx.variant.update({ where: { id: variantId }, data: changes });
    await recordAudit(tx, actor, {
      action: 'variant.update',
      entity: 'variant',
      entityId: variantId,
      before: pickChanged(before, changes),
      after: changes,
    });
  });
}

export function deleteVariant(
  productId: string,
  variantId: string,
  actor: Actor,
): Promise<ProductDetail> {
  return changeProduct(productId, async (tx) => {
    const { sku, size, color, priceOverride } = await requireVariant(tx, productId, variantId);
    if ((await tx.variant.count({ where: { productId } })) === 1) {
      throw HttpError.conflict('A product needs at least one variant');
    }
    await tx.variant.delete({ where: { id: variantId } });
    await recordAudit(tx, actor, {
      action: 'variant.delete',
      entity: 'variant',
      entityId: variantId,
      before: { productId, sku, size, color, priceOverride },
    });
  });
}

// ---------- Images ----------

export function addImage(
  productId: string,
  input: z.infer<typeof productImageInputSchema>,
  actor: Actor,
): Promise<ProductDetail> {
  return changeProduct(productId, async (tx) => {
    if (input.variantId) await requireVariant(tx, productId, input.variantId);
    const { id } = await tx.productImage.create({ data: { ...input, productId } });
    await recordAudit(tx, actor, {
      action: 'product_image.create',
      entity: 'product_image',
      entityId: id,
      after: { productId, ...input },
    });
  });
}

export function updateImage(
  productId: string,
  imageId: string,
  changes: z.infer<typeof updateProductImageSchema>,
  actor: Actor,
): Promise<ProductDetail> {
  return changeProduct(productId, async (tx) => {
    const before = await requireImage(tx, productId, imageId);
    if (changes.variantId) await requireVariant(tx, productId, changes.variantId);
    await tx.productImage.update({ where: { id: imageId }, data: changes });
    await recordAudit(tx, actor, {
      action: 'product_image.update',
      entity: 'product_image',
      entityId: imageId,
      before: pickChanged(before, changes),
      after: changes,
    });
  });
}

/** Removes the image from the product. The file itself stays in storage. */
export function deleteImage(
  productId: string,
  imageId: string,
  actor: Actor,
): Promise<ProductDetail> {
  return changeProduct(productId, async (tx) => {
    const before = await requireImage(tx, productId, imageId);
    await tx.productImage.delete({ where: { id: imageId } });
    await recordAudit(tx, actor, {
      action: 'product_image.delete',
      entity: 'product_image',
      entityId: imageId,
      before: { productId, ...toImage(before) },
    });
  });
}

// ---------- Helpers ----------

/** Runs a change to a product or one of its parts and returns the updated product. */
function changeProduct(
  productId: string,
  change: (tx: Tx) => Promise<void>,
): Promise<ProductDetail> {
  return prisma.$transaction(async (tx) => {
    // Also locks the row, so two people editing the same product take turns.
    const { count } = await tx.product.updateMany({
      where: { id: productId },
      data: { updatedAt: new Date() },
    });
    if (!count) throw HttpError.notFound('Product not found');
    await change(tx);
    return loadDetail(tx, productId);
  });
}

const newVariant = (
  { initialStock, ...fields }: z.infer<typeof createVariantSchema>,
  createdAt: Date,
) => ({ ...fields, createdAt, inventory: { create: { quantity: initialStock } } });

async function loadDetail(tx: Tx, id: string): Promise<ProductDetail> {
  const product = await tx.product.findUnique({ where: { id }, include: adminDetailInclude });
  if (!product) throw HttpError.notFound('Product not found');
  return toProductDetail(product);
}

async function requireVariant(tx: Tx, productId: string, id: string) {
  const variant = await tx.variant.findFirst({ where: { id, productId } });
  if (!variant) throw HttpError.notFound('Variant not found on this product');
  return variant;
}

async function requireImage(tx: Tx, productId: string, id: string) {
  const image = await tx.productImage.findFirst({ where: { id, productId } });
  if (!image) throw HttpError.notFound('Image not found on this product');
  return image;
}

async function requireCategory(tx: Tx, id: string) {
  if (!(await tx.category.count({ where: { id } }))) {
    throw HttpError.badRequest('Category not found');
  }
}
