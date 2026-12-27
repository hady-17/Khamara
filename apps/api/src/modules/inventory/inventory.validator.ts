import {
  inventoryListQuerySchema,
  updateInventoryRequestSchema,
  variantIdParamsSchema,
} from '@abaya/shared';

export const listSchemas = { query: inventoryListQuerySchema };
export const updateSchemas = { params: variantIdParamsSchema, body: updateInventoryRequestSchema };
