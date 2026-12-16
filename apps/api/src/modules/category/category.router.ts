import { Router } from 'express';
import { validate } from '../../middleware/validate';
import * as controller from './category.controller';
import { categoryProductsSchemas } from './category.validator';

/** Public, read-only. Category management lives under /api/admin. */
export const categoryRouter = Router();

categoryRouter.get('/', controller.tree);
categoryRouter.get('/:slug/products', validate(categoryProductsSchemas), controller.products);
