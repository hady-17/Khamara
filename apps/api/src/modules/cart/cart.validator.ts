import {
  addCartItemSchema,
  idParamsSchema,
  mergeCartSchema,
  updateCartItemSchema,
} from '@abaya/shared';

export const addItemSchemas = { body: addCartItemSchema };
export const updateItemSchemas = { params: idParamsSchema, body: updateCartItemSchema };
export const removeItemSchemas = { params: idParamsSchema };
export const mergeSchemas = { body: mergeCartSchema };
