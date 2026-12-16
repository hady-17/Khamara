import type {
  ApiSuccess,
  Paginated,
  ProductDetail,
  ProductSummary,
  productListQuerySchema,
  productSearchQuerySchema,
  slugParamsSchema,
} from '@abaya/shared';
import type { RequestHandler } from 'express';
import { validated } from '../../middleware/validate';
import * as productService from './product.service';

export const list: RequestHandler = async (req, res) => {
  const query = validated<typeof productListQuerySchema>(req, 'query');
  res.json((await productService.listProducts(query)) satisfies Paginated<ProductSummary>);
};

export const search: RequestHandler = async (req, res) => {
  const query = validated<typeof productSearchQuerySchema>(req, 'query');
  res.json((await productService.searchProducts(query)) satisfies Paginated<ProductSummary>);
};

export const getBySlug: RequestHandler = async (req, res) => {
  const { slug } = validated<typeof slugParamsSchema>(req, 'params');
  const data = await productService.getProductBySlug(slug);
  res.json({ data } satisfies ApiSuccess<ProductDetail>);
};
