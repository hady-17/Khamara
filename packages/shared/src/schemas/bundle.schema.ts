import { z } from 'zod';
import { MAX_BUNDLE_PRODUCTS, MAX_BUNDLE_QUANTITY } from '../constants/bundle-pricing';
import { MAX_MONEY } from '../constants/config';
import { DISCOUNT_TYPES } from '../types/enums';
import { idSchema, patchOf, slugSchema, textSchema, timestampSchema } from './common.schema';
import { productSummarySchema } from './product.schema';

export const discountTypeSchema = z.enum(DISCOUNT_TYPES);

const minorUnits = z.int().nonnegative();

/** One product in a bundle, and how many of it. */
export const bundleItemSchema = z.object({
  quantity: z.int().min(1),
  product: productSummarySchema,
});

/**
 * A bundle as the storefront shows it (GET /api/bundles). Prices are in minor units and add up
 * each product's `basePrice`; a size or colour with its own price isn't counted.
 */
export const bundleSchema = z.object({
  id: idSchema,
  slug: z.string(),
  nameEn: z.string(),
  nameAr: z.string(),
  discountType: discountTypeSchema,
  /** PERCENTAGE: 1-100. FIXED: the amount off, in minor units. */
  discountValue: z.int(),
  /** Ordered by product name. */
  items: z.array(bundleItemSchema),
  /** The pieces bought separately. */
  subtotal: minorUnits,
  /** What the bundle takes off the subtotal. */
  discount: minorUnits,
  /** subtotal - discount. */
  total: minorUnits,
  /** Every piece has something in stock. */
  inStock: z.boolean(),
});

/** In the admin, a bundle's pieces also say whether their product is shown in the shop. */
export const adminBundleSchema = bundleSchema.extend({
  items: z.array(bundleItemSchema.extend({ productIsActive: z.boolean() })),
  isActive: z.boolean(),
  /** On the storefront: the bundle is on, and so is every product in it. */
  isVisible: z.boolean(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const bundleItemInputSchema = z.object({
  productId: idSchema,
  quantity: z.int().min(1).max(MAX_BUNDLE_QUANTITY).default(1),
});

const bundleFieldsSchema = z.object({
  slug: slugSchema,
  nameEn: textSchema(120),
  nameAr: textSchema(120),
  discountType: discountTypeSchema,
  discountValue: z.int().min(1).max(MAX_MONEY),
  isActive: z.boolean().default(true),
  /** At least two different products. */
  items: z.array(bundleItemInputSchema).min(2).max(MAX_BUNDLE_PRODUCTS),
});

type Checked = {
  discountType?: z.infer<typeof discountTypeSchema> | undefined;
  discountValue?: number | undefined;
  items?: { productId: string }[] | undefined;
};

/** Checks that need no database. A change that sets only one of type and value is checked on save. */
const percentageIsAtMost100 = ({ discountType, discountValue }: Checked) =>
  discountType !== 'PERCENTAGE' || discountValue === undefined || discountValue <= 100;
const eachProductOnce = ({ items }: Checked) =>
  !items || new Set(items.map((item) => item.productId)).size === items.length;

const percentageIssue = { message: 'A percentage is at most 100', path: ['discountValue'] };
const duplicateIssue = { message: 'Each product can be added once', path: ['items'] };

/** POST /api/admin/bundles. */
export const createBundleSchema = bundleFieldsSchema
  .refine(percentageIsAtMost100, percentageIssue)
  .refine(eachProductOnce, duplicateIssue);

/** PATCH /api/admin/bundles/:id. Sending `items` replaces the whole list. */
export const updateBundleSchema = patchOf(bundleFieldsSchema)
  .refine(percentageIsAtMost100, percentageIssue)
  .refine(eachProductOnce, duplicateIssue);
