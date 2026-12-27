import { z } from 'zod';
import { DEFAULT_LOCALE, PRODUCT_IMAGES } from '../constants/config';
import { DISCOUNT_TYPES, PRODUCT_SORTS } from '../types/enums';
import {
  idSchema,
  localeSchema,
  moneySchema,
  paginationQuerySchema,
  patchOf,
  pinSchema,
  queryTextSchema,
  slugSchema,
  sortOrderSchema,
  stockSchema,
  textSchema,
  timestampSchema,
} from './common.schema';

// ---------- Category ----------

export const categorySchema = z.object({
  id: idSchema,
  slug: slugSchema,
  nameEn: z.string(),
  nameAr: z.string(),
  parentId: idSchema.nullable(),
  sortOrder: z.int(),
});

/** Category tree node as returned by GET /api/categories. */
export type CategoryNode = z.infer<typeof categorySchema> & { children: CategoryNode[] };
export const categoryNodeSchema: z.ZodType<CategoryNode> = categorySchema.extend({
  get children() {
    return z.array(categoryNodeSchema);
  },
});

export const createCategorySchema = z.object({
  slug: slugSchema,
  nameEn: textSchema(120),
  nameAr: textSchema(120),
  parentId: idSchema.nullable().default(null),
  sortOrder: sortOrderSchema.default(0),
});
export const updateCategorySchema = patchOf(createCategorySchema);

// ---------- Product & Variant ----------

/** ProductImage row. Ordered by sortOrder; variantId set for colour-specific photos. */
export const productImageSchema = z.object({
  id: idSchema,
  url: z.url(),
  altEn: z.string().nullable(),
  altAr: z.string().nullable(),
  sortOrder: z.int(),
  variantId: idSchema.nullable(),
});

/** Image added from the admin (after uploading the file to Supabase Storage). */
export const productImageInputSchema = z.object({
  url: z.url({ protocol: /^https?$/ }).max(2048),
  altEn: z.string().trim().max(200).nullable().default(null),
  altAr: z.string().trim().max(200).nullable().default(null),
  sortOrder: sortOrderSchema.default(0),
  /** Must belong to the same product. */
  variantId: idSchema.nullable().default(null),
});

/** POST /api/admin/products/:id/images/upload query. The body is the image file itself. */
export const uploadProductImageQuerySchema = z.object({
  /** Must belong to the same product. */
  variantId: idSchema.optional(),
});

export const updateProductImageSchema = patchOf(productImageInputSchema.omit({ url: true }));

export const variantSchema = z.object({
  id: idSchema,
  sku: z.string(),
  size: z.string(),
  color: z.string(),
  /** Overrides Product.basePrice when set. */
  priceOverride: moneySchema.nullable(),
  isActive: z.boolean(),
  /** quantity - reserved_quantity, never negative. */
  availableQuantity: z.int().nonnegative(),
});

/** Product in lists/grids. Carries the first two images (main + hover); the detail has them all. */
export const productSummarySchema = z.object({
  id: idSchema,
  slug: slugSchema,
  nameEn: z.string(),
  nameAr: z.string(),
  basePrice: moneySchema,
  categoryId: idSchema,
  images: z.array(productImageSchema),
  inStock: z.boolean(),
});

/** Product detail page (GET /api/products/:slug). */
export const productDetailSchema = productSummarySchema.extend({
  descriptionEn: z.string(),
  descriptionAr: z.string(),
  isActive: z.boolean(),
  variants: z.array(variantSchema),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

const priceQuerySchema = z.coerce.number().pipe(moneySchema);

/** GET /api/products query. Prices are in minor units (USD cents). */
export const productListQuerySchema = paginationQuerySchema.extend({
  category: slugSchema.optional(),
  size: queryTextSchema(32).optional(),
  color: queryTextSchema(32).optional(),
  minPrice: priceQuerySchema.optional(),
  maxPrice: priceQuerySchema.optional(),
  /** true: only products in stock. false or omitted: no stock filter. */
  inStock: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  sort: z.enum(PRODUCT_SORTS).default('newest'),
  /** Which name sort=name uses. */
  locale: localeSchema.default(DEFAULT_LOCALE),
});

/** GET /api/categories/:slug/products query: the category comes from the path. */
export const categoryProductsQuerySchema = productListQuerySchema.omit({ category: true });

/** GET /api/products/search query. */
export const productSearchQuerySchema = paginationQuerySchema.extend({
  q: queryTextSchema(100),
});

// ---------- Admin products ----------

/** Product in the admin list. Includes inactive products. */
export const adminProductSummarySchema = productSummarySchema.extend({
  isActive: z.boolean(),
  updatedAt: timestampSchema,
});

/** GET /api/admin/products query. */
export const adminProductListQuerySchema = paginationQuerySchema.extend({
  q: queryTextSchema(100).optional(),
  category: slugSchema.optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const createVariantSchema = z.object({
  sku: textSchema(64),
  size: textSchema(32),
  color: textSchema(32),
  priceOverride: moneySchema.nullable().default(null),
  isActive: z.boolean().default(true),
  initialStock: stockSchema.default(0),
});

export const createProductSchema = z.object({
  // GET /api/products/search is a route of its own.
  slug: slugSchema.refine((slug) => slug !== 'search', 'This slug is reserved'),
  nameEn: textSchema(200),
  nameAr: textSchema(200),
  descriptionEn: z.string().trim().max(5000).default(''),
  descriptionAr: z.string().trim().max(5000).default(''),
  categoryId: idSchema,
  basePrice: moneySchema,
  isActive: z.boolean().default(true),
  images: z
    .array(productImageInputSchema.omit({ variantId: true }))
    .max(PRODUCT_IMAGES.maxPerProduct)
    .default([]),
  variants: z.array(createVariantSchema).min(1, 'A product needs at least one variant'),
});

/** Variants and images are managed through their own endpoints once the product exists. */
export const updateProductSchema = patchOf(
  createProductSchema.omit({ variants: true, images: true }),
);

export const updateVariantSchema = patchOf(createVariantSchema.omit({ initialStock: true }));

// ---------- Changing what already exists ----------

/**
 * Editing or removing a product, a variant or a photo that exists needs the admin's PIN,
 * and a reason, which is kept in the audit log. Adding new things doesn't.
 */
export const changeGuardSchema = z.object({
  pin: pinSchema,
  reason: z.string().trim().min(3).max(500),
});

/** PATCH /api/admin/products/:id: the changes, with the guard beside them. */
export const updateProductRequestSchema = updateProductSchema.and(changeGuardSchema);
/** PATCH /api/admin/products/:id/variants/:variantId */
export const updateVariantRequestSchema = updateVariantSchema.and(changeGuardSchema);
/** PATCH /api/admin/products/:id/images/:imageId */
export const updateProductImageRequestSchema = updateProductImageSchema.and(changeGuardSchema);

// ---------- Bundle ----------

export const bundleItemSchema = z.object({
  productId: idSchema,
  quantity: z.int().min(1),
});

export const bundleSchema = z.object({
  id: idSchema,
  slug: slugSchema,
  nameEn: z.string(),
  nameAr: z.string(),
  discountType: z.enum(DISCOUNT_TYPES),
  /** PERCENTAGE: 1-100. FIXED: amount off in minor units. */
  discountValue: z.int().positive(),
  items: z.array(bundleItemSchema.extend({ product: productSummarySchema })),
});

export const createBundleSchema = z
  .object({
    slug: slugSchema,
    nameEn: textSchema(200),
    nameAr: textSchema(200),
    discountType: z.enum(DISCOUNT_TYPES),
    discountValue: z.int().positive(),
    items: z.array(bundleItemSchema).min(2, 'A bundle needs at least two products'),
  })
  .refine((b) => b.discountType !== 'PERCENTAGE' || b.discountValue <= 100, {
    message: 'Percentage discount cannot exceed 100',
    path: ['discountValue'],
  });
