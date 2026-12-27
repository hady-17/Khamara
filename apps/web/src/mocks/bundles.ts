import {
  bundlePricing,
  createBundleSchema,
  updateBundleSchema,
  type AdminBundle,
  type Bundle,
  type CreateBundleInput,
  type DiscountType,
  type UpdateBundleInput,
} from '@abaya/shared';
import { ApiRequestError } from '../lib/api';
import { newId } from '../lib/utils';
import { products, toProductSummary } from './products';
import { load, save } from './storage';

// Two sample bundles for the storefront, and the admin's own copy of them in localStorage.
// The admin's edits stay in the admin, as with shipping zones: the shop reads the sample ones.

type Piece = { productId: string; quantity: number };
type Stored = {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  discountType: DiscountType;
  discountValue: number;
  isActive: boolean;
  items: Piece[];
  createdAt: string;
  updatedAt: string;
};

const byId = new Map(products.map((p) => [p.id, p]));
const idOf = (slug: string) => products.find((p) => p.slug === slug)?.id ?? '';

const seed = (): Stored[] => {
  const made = '2026-12-01T09:00:00.000Z';
  const base = { isActive: true, createdAt: made, updatedAt: made };
  const bundles: Stored[] = [
    {
      ...base,
      id: 'c0000000-0000-4000-8000-000000000001',
      slug: 'evening-set',
      nameEn: 'Evening set',
      nameAr: 'طقم السهرة',
      discountType: 'PERCENTAGE',
      discountValue: 10,
      items: [
        { productId: idOf('navy-satin-abaya'), quantity: 1 },
        { productId: idOf('chiffon-hijab'), quantity: 2 },
      ],
    },
    {
      ...base,
      id: 'c0000000-0000-4000-8000-000000000002',
      slug: 'everyday-pair',
      nameEn: 'Everyday pair',
      nameAr: 'ثنائي كل يوم',
      discountType: 'FIXED',
      discountValue: 1500,
      items: [
        { productId: idOf('classic-crepe-abaya'), quantity: 1 },
        { productId: idOf('two-tone-satin-abaya'), quantity: 1 },
      ],
    },
  ];
  // A sample product that is gone would leave a bundle with a hole, so it's left out.
  return bundles.filter((b) => b.items.every((item) => item.productId));
};

/** A saved bundle as the API would send it: priced from today's product prices. */
function toAdmin(stored: Stored): AdminBundle {
  const items = stored.items
    .flatMap(({ productId, quantity }) => {
      const product = byId.get(productId);
      return product
        ? [{ quantity, product: toProductSummary(product), productIsActive: product.isActive }]
        : [];
    })
    .sort((a, b) => a.product.nameEn.localeCompare(b.product.nameEn));
  const pricing = bundlePricing(
    items.map(({ quantity, product }) => ({ quantity, price: product.basePrice })),
    stored.discountType,
    stored.discountValue,
  );
  return {
    id: stored.id,
    slug: stored.slug,
    nameEn: stored.nameEn,
    nameAr: stored.nameAr,
    discountType: stored.discountType,
    discountValue: stored.discountValue,
    items,
    ...pricing,
    inStock: items.every(({ product }) => product.inStock),
    isActive: stored.isActive,
    isVisible: stored.isActive && items.every((item) => item.productIsActive),
    createdAt: stored.createdAt,
    updatedAt: stored.updatedAt,
  };
}

const toPublic = (bundle: AdminBundle): Bundle => ({
  id: bundle.id,
  slug: bundle.slug,
  nameEn: bundle.nameEn,
  nameAr: bundle.nameAr,
  discountType: bundle.discountType,
  discountValue: bundle.discountValue,
  items: bundle.items.map(({ quantity, product }) => ({ quantity, product })),
  subtotal: bundle.subtotal,
  discount: bundle.discount,
  total: bundle.total,
  inStock: bundle.inStock,
});

/** What the shop shows. Fixed, since the shop's pages are built on the server, without localStorage. */
export const bundles: Bundle[] = seed()
  .map(toAdmin)
  .filter((bundle) => bundle.isVisible)
  .map(toPublic);

// ---------- Admin ----------

const KEY = 'khamara-mock-bundles';
const read = () => load<Stored[]>(KEY, seed);

const refused = (message: string) => new ApiRequestError(400, 'BAD_REQUEST', message);
const notFound = () => new ApiRequestError(404, 'NOT_FOUND', 'Bundle not found');

export const listBundles = (): AdminBundle[] =>
  read()
    .map(toAdmin)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

/** The API's rules: the products exist, and a fixed discount leaves something to pay. */
function check(type: DiscountType, value: number, pieces: Piece[]) {
  if (pieces.some((piece) => !byId.has(piece.productId))) throw refused('A product was not found');
  if (type === 'PERCENTAGE') {
    if (value > 100) throw refused('A percentage is at most 100');
    return;
  }
  const subtotal = pieces.reduce(
    (sum, { productId, quantity }) => sum + (byId.get(productId)?.basePrice ?? 0) * quantity,
    0,
  );
  if (value >= subtotal) throw refused('The discount must be less than the pieces cost together');
}

function slugIsFree(all: Stored[], slug: string, except?: string) {
  if (all.some((b) => b.slug === slug && b.id !== except)) {
    throw new ApiRequestError(409, 'CONFLICT', 'Already in use: slug');
  }
}

export function createBundle(input: CreateBundleInput): void {
  const { items, ...fields } = createBundleSchema.parse(input);
  const all = read();
  slugIsFree(all, fields.slug);
  check(fields.discountType, fields.discountValue, items);
  const now = new Date().toISOString();
  all.push({ ...fields, items, id: newId(), createdAt: now, updatedAt: now });
  save(KEY, all);
}

export function updateBundle(id: string, input: UpdateBundleInput): void {
  const changes = updateBundleSchema.parse(input);
  const all = read();
  const bundle = all.find((b) => b.id === id);
  if (!bundle) throw notFound();
  if (changes.slug) slugIsFree(all, changes.slug, id);
  const next = { ...bundle, ...changes, items: changes.items ?? bundle.items };
  check(next.discountType, next.discountValue, next.items);
  Object.assign(bundle, next, { updatedAt: new Date().toISOString() });
  save(KEY, all);
}

export function deleteBundle(id: string): void {
  const all = read();
  if (!all.some((b) => b.id === id)) throw notFound();
  save(
    KEY,
    all.filter((b) => b.id !== id),
  );
}
