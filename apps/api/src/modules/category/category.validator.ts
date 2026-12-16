import { categoryProductsQuerySchema, slugParamsSchema } from '@abaya/shared';

export const categoryProductsSchemas = {
  params: slugParamsSchema,
  query: categoryProductsQuerySchema,
};
