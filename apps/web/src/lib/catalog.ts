import {
  productListQuerySchema,
  type Category,
  type CategoryNode,
  type Locale,
  type ProductListQuery,
} from '@abaya/shared';

/** Sizes offered as filters. The API has no list of the sizes in use. */
export const SIZES = ['52', '54', '56', '58'];

/** Every size a product can be given. */
export const ALL_SIZES = [...SIZES, 'One size'];

/** Price ranges offered as filters, in cents. */
export const PRICE_RANGES = [
  { key: 'under50', minPrice: undefined, maxPrice: '4999' },
  { key: 'from50to100', minPrice: '5000', maxPrice: '10000' },
  { key: 'over100', minPrice: '10001', maxPrice: undefined },
] as const;

/** At this many units or fewer, a size counts as running low. */
export const LOW_STOCK = 3;

export type SearchParams = Record<string, string | string[] | undefined>;

const FILTER_KEYS = [
  'category',
  'size',
  'color',
  'minPrice',
  'maxPrice',
  'inStock',
  'sort',
  'page',
] as const;
export type Filters = Partial<Record<(typeof FILTER_KEYS)[number], string>>;

export const firstValue = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

/**
 * Reads listing filters from the URL. Each one is checked by itself, so a
 * mistyped value drops that filter rather than failing the page.
 */
export function parseFilters(
  params: SearchParams,
  locale: Locale,
): { filters: Filters; query: ProductListQuery } {
  const filters: Filters = {};
  for (const key of FILTER_KEYS) {
    const value = firstValue(params[key]);
    if (value && productListQuerySchema.shape[key].safeParse(value).success) filters[key] = value;
  }
  return { filters, query: productListQuerySchema.parse({ ...filters, locale }) };
}

/** Listing link with some filters changed. `undefined` removes one. Changes go back to page 1. */
export function filterHref(filters: Filters, change: Filters = {}): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...filters, page: undefined, ...change })) {
    if (value) query.set(key, value);
  }
  const text = query.toString();
  return text ? `/products?${text}` : '/products';
}

/** Path from the top-level category down to the one with this slug, or [] if there's none. */
export function categoryPath(tree: CategoryNode[], slug: string | undefined): Category[] {
  for (const node of tree) {
    if (node.slug === slug) return [node];
    const below = categoryPath(node.children, slug);
    if (below.length) return [node, ...below];
  }
  return [];
}

/** Every category in the tree as a flat list, parents first. */
export const flattenCategories = (tree: CategoryNode[]): CategoryNode[] =>
  tree.flatMap((node) => [node, ...flattenCategories(node.children)]);

/** The most specific categories: what a shopper picks between. */
export const leafCategories = (tree: CategoryNode[]): CategoryNode[] =>
  flattenCategories(tree).filter((node) => node.children.length === 0);
