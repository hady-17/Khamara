import {
  adminProductListQuerySchema,
  changeGuardSchema,
  createProductSchema,
  createVariantSchema,
  idParamsSchema,
  idSchema,
  productImageInputSchema,
  updateProductImageRequestSchema,
  updateProductRequestSchema,
  updateVariantRequestSchema,
  uploadProductImageQuerySchema,
} from '@abaya/shared';

export const variantParamsSchema = idParamsSchema.extend({ variantId: idSchema });
export const imageParamsSchema = idParamsSchema.extend({ imageId: idSchema });

export const listSchemas = { query: adminProductListQuerySchema };
export const byIdSchemas = { params: idParamsSchema };
export const createSchemas = { body: createProductSchema };
export const updateSchemas = { params: idParamsSchema, body: updateProductRequestSchema };
export const deleteSchemas = { params: idParamsSchema, body: changeGuardSchema };

export const addVariantSchemas = { params: idParamsSchema, body: createVariantSchema };
export const updateVariantSchemas = {
  params: variantParamsSchema,
  body: updateVariantRequestSchema,
};
export const deleteVariantSchemas = { params: variantParamsSchema, body: changeGuardSchema };

export const addImageSchemas = { params: idParamsSchema, body: productImageInputSchema };
export const uploadImageSchemas = { params: idParamsSchema, query: uploadProductImageQuerySchema };
export const updateImageSchemas = {
  params: imageParamsSchema,
  body: updateProductImageRequestSchema,
};
export const deleteImageSchemas = { params: imageParamsSchema, body: changeGuardSchema };
