import type {
  ApiSuccess,
  CategoryNode,
  Paginated,
  ProductSummary,
  categoryProductsQuerySchema,
  slugParamsSchema,
} from '@abaya/shared';
import type { RequestHandler } from 'express';
import { HttpError } from '../../lib/http-error';
import { validated } from '../../middleware/validate';
import { listProducts } from '../product/product.service';
import * as categoryService from './category.service';

export const tree: RequestHandler = async (_req, res) => {
  const data = await categoryService.getCategoryTree();
  res.json({ data } satisfies ApiSuccess<CategoryNode[]>);
};

export const products: RequestHandler = async (req, res) => {
  const { slug } = validated<typeof slugParamsSchema>(req, 'params');
  const query = validated<typeof categoryProductsQuerySchema>(req, 'query');
  if (!(await categoryService.categoryExists(slug))) {
    throw HttpError.notFound('Category not found');
  }
  res.json((await listProducts({ ...query, category: slug })) satisfies Paginated<ProductSummary>);
};
