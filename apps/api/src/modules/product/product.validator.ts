import { productListQuerySchema, productSearchQuerySchema, slugParamsSchema } from '@abaya/shared';

export const listProductsSchemas = { query: productListQuerySchema };
export const searchProductsSchemas = { query: productSearchQuerySchema };
export const getProductSchemas = { params: slugParamsSchema };
