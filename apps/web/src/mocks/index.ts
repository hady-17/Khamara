import {
  DEFAULT_CURRENCY,
  guestCheckoutSchema,
  paginationMeta,
  type CategoryNode,
  type GuestCheckoutInput,
  type Order,
  type Paginated,
  type ProductDetail,
  type ProductListQuery,
  type ProductSearchQuery,
  type ProductSummary,
} from '@abaya/shared';
import { newId } from '../lib/utils';
import { categories } from './categories';
import { products } from './products';
import { shippingZones } from './shipping';

export { categories, shippingZones };

// These follow the API's rules (apps/api/src/modules/product/product.service.ts),
// so turning NEXT_PUBLIC_USE_MOCK off doesn't change what a filter means.

const toSummary = (p: ProductDetail): ProductSummary => ({
  id: p.id,
  slug: p.slug,
  nameEn: p.nameEn,
  nameAr: p.nameAr,
  basePrice: p.basePrice,
  categoryId: p.categoryId,
  images: p.images.slice(0, 2),
  inStock: p.inStock,
});

function paginate(all: ProductDetail[], page: number, pageSize: number): Paginated<ProductSummary> {
  return {
    data: all.slice((page - 1) * pageSize, page * pageSize).map(toSummary),
    meta: paginationMeta(page, pageSize, all.length),
  };
}

/** Ids of the category with this slug and everything under it. */
function idsWithin(nodes: CategoryNode[], slug: string, inside = false): string[] {
  return nodes.flatMap((node) => {
    const match = inside || node.slug === slug;
    return [...(match ? [node.id] : []), ...idsWithin(node.children, slug, match)];
  });
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

const COMPARE: Record<
  ProductListQuery['sort'],
  (a: ProductDetail, b: ProductDetail, locale: ProductListQuery['locale']) => number
> = {
  newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
  price_asc: (a, b) => a.basePrice - b.basePrice,
  price_desc: (a, b) => b.basePrice - a.basePrice,
  name: (a, b, locale) =>
    locale === 'ar' ? a.nameAr.localeCompare(b.nameAr, 'ar') : a.nameEn.localeCompare(b.nameEn),
};

export function listProducts(query: ProductListQuery): Paginated<ProductSummary> {
  const { category, size, color, minPrice = 0, maxPrice = Infinity, inStock } = query;
  const ids = category ? idsWithin(categories, category) : null;

  const found = products.filter(
    (p) =>
      (!ids || ids.includes(p.categoryId)) &&
      // One variant has to satisfy every filter at once.
      p.variants.some((v) => {
        const price = v.priceOverride ?? p.basePrice;
        return (
          (!size || same(v.size, size)) &&
          (!color || same(v.color, color)) &&
          price >= minPrice &&
          price <= maxPrice &&
          (!inStock || v.availableQuantity > 0)
        );
      }),
  );
  found.sort((a, b) => COMPARE[query.sort](a, b, query.locale));
  return paginate(found, query.page, query.pageSize);
}

/** Evens out Arabic spelling: عبايه finds عباية, احمر finds أحمر. */
const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[أإآى]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[ً-ْـ]/g, '');

export function searchProducts(query: ProductSearchQuery): Paginated<ProductSummary> {
  const words = normalize(query.q).split(/\s+/);
  const hasAll = (text: string) => words.every((w) => normalize(text).includes(w));
  const names = (p: ProductDetail) => `${p.nameEn} ${p.nameAr}`;
  const flat = categories.flatMap((c) => [c, ...c.children]);

  const found = products.filter((p) => {
    const category = flat.find((c) => c.id === p.categoryId);
    const variants = p.variants.flatMap((v) => [v.color, v.sku]);
    return hasAll(
      [
        names(p),
        p.descriptionEn,
        p.descriptionAr,
        category?.nameEn,
        category?.nameAr,
        ...variants,
      ].join(' '),
    );
  });
  // Name matches first
  found.sort((a, b) => Number(hasAll(names(b))) - Number(hasAll(names(a))));
  return paginate(found, query.page, query.pageSize);
}

export const findProduct = (slug: string): ProductDetail | null =>
  products.find((p) => p.slug === slug) ?? null;

/** Builds the order the API would return. Nothing is saved or sent anywhere. */
export function createOrder(
  input: GuestCheckoutInput,
  lines: { variantId: string; quantity: number }[],
): Order {
  const { contact, address, shippingZoneId, notes } = guestCheckoutSchema.parse(input);
  const zone = shippingZones.find((z) => z.id === shippingZoneId);
  if (!zone?.regions.includes(address.region)) throw new Error('No delivery to this region');
  if (lines.length === 0) throw new Error('The cart is empty');

  const items = lines.map(({ variantId, quantity }) => {
    const product = products.find((p) => p.variants.some((v) => v.id === variantId));
    const variant = product?.variants.find((v) => v.id === variantId);
    if (!product || !variant || variant.availableQuantity < quantity) {
      throw new Error('Not enough stock');
    }
    const unitPrice = variant.priceOverride ?? product.basePrice;
    return {
      id: newId(),
      variantId,
      quantity,
      unitPrice,
      lineTotal: unitPrice * quantity,
      productSnapshot: {
        productId: product.id,
        slug: product.slug,
        nameEn: product.nameEn,
        nameAr: product.nameAr,
        sku: variant.sku,
        size: variant.size,
        color: variant.color,
        imageUrl: product.images[0]?.url ?? null,
      },
    };
  });

  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const total = subtotal + zone.fee;
  const now = new Date().toISOString();
  return {
    id: newId(),
    orderNumber: '10001',
    status: 'PENDING',
    currency: DEFAULT_CURRENCY,
    subtotal,
    shippingFee: zone.fee,
    total,
    addressSnapshot: { ...address, fullName: contact.fullName, phone: contact.phone },
    notes,
    items,
    payments: [{ id: newId(), method: 'COD', status: 'PENDING', amount: total, reference: null }],
    createdAt: now,
    updatedAt: now,
  };
}
