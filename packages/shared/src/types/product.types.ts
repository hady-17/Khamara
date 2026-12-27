import type { z } from 'zod';
import type {
  adminProductListQuerySchema,
  adminProductSummarySchema,
  bundleSchema,
  categoryProductsQuerySchema,
  categorySchema,
  changeGuardSchema,
  createBundleSchema,
  createCategorySchema,
  createProductSchema,
  createVariantSchema,
  productDetailSchema,
  productImageInputSchema,
  productImageSchema,
  productListQuerySchema,
  productSearchQuerySchema,
  productSummarySchema,
  updateCategorySchema,
  updateProductImageSchema,
  updateProductSchema,
  updateVariantSchema,
  variantSchema,
} from '../schemas/product.schema';

export type { CategoryNode } from '../schemas/product.schema';
export type Category = z.infer<typeof categorySchema>;
export type ProductImage = z.infer<typeof productImageSchema>;
export type Variant = z.infer<typeof variantSchema>;
export type ProductSummary = z.infer<typeof productSummarySchema>;
export type ProductDetail = z.infer<typeof productDetailSchema>;
export type AdminProductSummary = z.infer<typeof adminProductSummarySchema>;
export type AdminProductListQuery = z.infer<typeof adminProductListQuerySchema>;
export type Bundle = z.infer<typeof bundleSchema>;
export type ProductListQuery = z.infer<typeof productListQuerySchema>;
export type CategoryProductsQuery = z.infer<typeof categoryProductsQuerySchema>;
export type ProductSearchQuery = z.infer<typeof productSearchQuerySchema>;

export type CreateCategoryInput = z.input<typeof createCategorySchema>;
export type UpdateCategoryInput = z.input<typeof updateCategorySchema>;
export type CreateProductInput = z.input<typeof createProductSchema>;
export type UpdateProductInput = z.input<typeof updateProductSchema>;
export type CreateVariantInput = z.input<typeof createVariantSchema>;
export type UpdateVariantInput = z.input<typeof updateVariantSchema>;
export type ProductImageInput = z.input<typeof productImageInputSchema>;
export type UpdateProductImageInput = z.input<typeof updateProductImageSchema>;
/** The PIN and the reason that go with a change to something that exists. */
export type ChangeGuard = z.input<typeof changeGuardSchema>;
export type CreateBundleInput = z.input<typeof createBundleSchema>;
