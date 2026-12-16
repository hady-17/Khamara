import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import type { ApiError } from '@abaya/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { HttpError } from '../lib/http-error';
import * as categoryService from '../modules/category/category.service';
import * as productService from '../modules/product/product.service';

// Routing, validation and error shapes. The services are mocked, so no database is needed.
vi.mock('../modules/product/product.service');
vi.mock('../modules/category/category.service');

const emptyPage = { data: [], meta: { page: 1, pageSize: 24, total: 0, totalPages: 1 } };
let server: Server;

const get = async (path: string) => {
  const { port } = server.address() as AddressInfo;
  const res = await fetch(`http://127.0.0.1:${port}/api${path}`);
  return { status: res.status, body: await res.json() };
};

beforeAll(async () => {
  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
});
afterAll(() => new Promise((resolve) => server.close(resolve)));

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(productService.listProducts).mockResolvedValue(emptyPage);
  vi.mocked(productService.searchProducts).mockResolvedValue(emptyPage);
});

describe('products', () => {
  it('parses list filters and applies defaults', async () => {
    const res = await get('/products?category=abayas&minPrice=1000&inStock=true');
    expect(res).toEqual({ status: 200, body: emptyPage });
    expect(productService.listProducts).toHaveBeenCalledWith({
      category: 'abayas',
      minPrice: 1000,
      inStock: true,
      sort: 'newest',
      locale: 'ar',
      page: 1,
      pageSize: 24,
    });
  });

  it.each([
    'page=0',
    'page=10001',
    'pageSize=101',
    'minPrice=abc',
    'maxPrice=2147483648',
    'sort=random',
    'color=%00',
    'size=52&size=54',
  ])('rejects ?%s', async (query) => {
    const res = await get(`/products?${query}`);
    expect(res.status).toBe(400);
    expect((res.body as ApiError).error.code).toBe('BAD_REQUEST');
    expect(productService.listProducts).not.toHaveBeenCalled();
  });

  it('routes /search to search, not to a product slug', async () => {
    expect((await get('/products/search?q=%20abaya%20')).status).toBe(200);
    expect(productService.searchProducts).toHaveBeenCalledWith({
      q: 'abaya',
      page: 1,
      pageSize: 24,
    });
    expect(productService.getProductBySlug).not.toHaveBeenCalled();
    expect((await get('/products/search')).status).toBe(400);
  });

  it('returns 404 for an unknown product', async () => {
    vi.mocked(productService.getProductBySlug).mockRejectedValue(HttpError.notFound());
    const res = await get('/products/nope');
    expect(res.status).toBe(404);
    expect((res.body as ApiError).error.code).toBe('NOT_FOUND');
  });

  it('turns an unexpected failure into a 500', async () => {
    vi.mocked(productService.listProducts).mockRejectedValue(new Error('db down'));
    const res = await get('/products');
    expect(res.status).toBe(500);
    expect((res.body as ApiError).error.code).toBe('INTERNAL_ERROR');
  });
});

describe('categories', () => {
  it('returns the tree under data', async () => {
    vi.mocked(categoryService.getCategoryTree).mockResolvedValue([]);
    expect(await get('/categories')).toEqual({ status: 200, body: { data: [] } });
  });

  it('takes the category from the path, not the query', async () => {
    vi.mocked(categoryService.categoryExists).mockResolvedValue(true);
    expect((await get('/categories/hijabs/products?category=abayas')).status).toBe(200);
    expect(productService.listProducts).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'hijabs' }),
    );
  });

  it('returns 404 for an unknown category', async () => {
    vi.mocked(categoryService.categoryExists).mockResolvedValue(false);
    expect((await get('/categories/nope/products')).status).toBe(404);
    expect(productService.listProducts).not.toHaveBeenCalled();
  });
});
