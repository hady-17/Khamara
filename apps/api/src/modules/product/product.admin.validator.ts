import {
  adminProductListQuerySchema,
  createProductSchema,
  createVariantSchema,
  idParamsSchema,
  idSchema,
  productImageInputSchema,
  updateProductImageSchema,
  updateProductSchema,
  updateVariantSchema,
  uploadProductImageQuerySchema,
} from '@abaya/shared';

export const variantParamsSchema = idParamsSchema.extend({ variantId: idSchema });
export const imageParamsSchema = idParamsSchema.extend({ imageId: idSchema });

export const listSchemas = { query: adminProductListQuerySchema };
export const byIdSchemas = { params: idParamsSchema };
export const createSchemas = { body: createProductSchema };
export const updateSchemas = { params: idParamsSchema, body: updateProductSchema };

export const addVariantSchemas = { params: idParamsSchema, body: createVariantSchema };
export const updateVariantSchemas = { params: variantParamsSchema, body: updateVariantSchema };
export const deleteVariantSchemas = { params: variantParamsSchema };

export const addImageSchemas = { params: idParamsSchema, body: productImageInputSchema };
export const uploadImageSchemas = { params: idParamsSchema, query: uploadProductImageQuerySchema };
export const updateImageSchemas = { params: imageParamsSchema, body: updateProductImageSchema };
export const deleteImageSchemas = { params: imageParamsSchema };
