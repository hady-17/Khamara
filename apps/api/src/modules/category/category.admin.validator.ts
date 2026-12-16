import { createCategorySchema, idParamsSchema, updateCategorySchema } from '@abaya/shared';

export const createSchemas = { body: createCategorySchema };
export const updateSchemas = { params: idParamsSchema, body: updateCategorySchema };
export const deleteSchemas = { params: idParamsSchema };
