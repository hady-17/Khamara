import { createBundleSchema, idParamsSchema, updateBundleSchema } from '@abaya/shared';

export const idSchemas = { params: idParamsSchema };
export const createSchemas = { body: createBundleSchema };
export const updateSchemas = { params: idParamsSchema, body: updateBundleSchema };
