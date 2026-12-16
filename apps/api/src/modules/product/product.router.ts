import { Router } from 'express';
import { validate } from '../../middleware/validate';
import * as controller from './product.controller';
import { getProductSchemas, listProductsSchemas, searchProductsSchemas } from './product.validator';

/** Public, read-only. Product management lives under /api/admin. */
export const productRouter = Router();

productRouter.get('/', validate(listProductsSchemas), controller.list);
// Before /:slug, otherwise "search" would be read as a product slug.
productRouter.get('/search', validate(searchProductsSchemas), controller.search);
productRouter.get('/:slug', validate(getProductSchemas), controller.getBySlug);
