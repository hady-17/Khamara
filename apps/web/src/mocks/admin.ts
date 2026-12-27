import {
  canTransitionReturn,
  cancelOrderSchema,
  canTransition,
  changeGuardSchema,
  createCategorySchema,
  createProductSchema,
  auditLogQuerySchema,
  createReturnSchema,
  createShippingZoneSchema,
  createVariantSchema,
  DEFAULT_CURRENCY,
  isSystemOnlyTransition,
  ORDER_STATUSES,
  paginationMeta,
  returnRequiresPin,
  updateCategorySchema,
  updateInventorySchema,
  updateOrderStatusSchema,
  updateProductImageSchema,
  updateProductSchema,
  updateReturnSchema,
  updateSettingsSchema,
  updateShippingZoneSchema,
  updateVariantSchema,
  type AdminShippingZone,
  type AuditEntry,
  type AuditLogQuery,
  type AdminProductListQuery,
  type AdminProductSummary,
  type AdjustPointsInput,
  type CancelOrderInput,
  type Category,
  type ChangeGuard,
  type CategoryNode,
  type CreateCategoryInput,
  type CreateProductInput,
  type CreateReturnInput,
  type CreateShippingZoneInput,
  type CreateVariantInput,
  type InventoryItem,
  type InventoryListQuery,
  type LebanonRegion,
  type LoyaltyCard,
  type Order,
  type OrderListQuery,
  type OrderStatus,
  type Paginated,
  type ProductDetail,
  type Return,
  type StoreSettings,
  type UpdateSettingsInput,
  type UpdateShippingZoneInput,
  type UpdateInventoryInput,
  type UpdateOrderStatusInput,
  type UpdateProductImageInput,
  type UpdateProductInput,
  type UpdateReturnInput,
  type UpdateVariantInput,
  type Variant,
  type SetPinInput,
} from '@abaya/shared';
import type { AdminOrder, Dashboard } from '../lib/admin';
import { ApiRequestError } from '../lib/api';
import { flattenCategories } from '../lib/catalog';
import { newId } from '../lib/utils';
import { auditLog } from './audit';
import { categories } from './categories';
import { allOrders, newEvent, replaceOrder, storeGuestOrder } from './orders';
import { products } from './products';
import { shippingZones } from './shipping';
import { load, nextOrderNumber, save } from './storage';
import { adjustCustomerPoints, getCustomerDetail, listCustomerSummaries } from './account';

// The admin API, pretended in this browser. It refuses the same things the real one
// does. Changes show in the admin only: the shop's pages are made on the server,
// which can't see this browser's storage.

/** PIN used in every mock that requires one. The UI shows it as a hint. */
const PIN_KEY = 'khamara-mock-pin';
const DEFAULT_PIN = '1234';
const currentPin = () => localStorage.getItem(PIN_KEY) ?? DEFAULT_PIN;

/** Throws what the API does for a wrong PIN. */
export function verifyMockPin(pin: string): void {
  if (pin !== currentPin()) throw wrongPin();
}

export function setAdminPin({ pin, currentPin: given }: SetPinInput): void {
  if (given !== currentPin()) throw wrongPin();
  localStorage.setItem(PIN_KEY, pin);
}
const wrongPin = () => new ApiRequestError(403, 'INVALID_PIN', 'Wrong PIN');

const KEY = 'khamara-mock-catalog';
type Catalog = {
  products: ProductDetail[];
  categories: Category[];
  /** Units held in carts, by variant. */
  reserved: Record<string, number>;
};

const conflict = (message: string) => new ApiRequestError(409, 'CONFLICT', message);
const notFound = () => new ApiRequestError(404, 'NOT_FOUND', 'Not found');

const readCatalog = () =>
  load<Catalog>(KEY, () => ({
    products,
    categories: flattenCategories(categories).map(
      ({ id, slug, nameEn, nameAr, parentId, sortOrder }) => ({
        id,
        slug,
        nameEn,
        nameAr,
        parentId,
        sortOrder,
      }),
    ),
    reserved: Object.fromEntries(products.slice(0, 3).map((p) => [p.variants[1]?.id ?? '', 1])),
  }));

/** Runs `change` on the catalogue and saves it, unless it throws. */
function changeCatalog<T>(change: (catalog: Catalog) => T): T {
  const catalog = readCatalog();
  const result = change(catalog);
  save(KEY, catalog);
  return result;
}

const paginate = <T>(all: T[], { page, pageSize }: { page: number; pageSize: number }) => ({
  data: all.slice((page - 1) * pageSize, page * pageSize),
  meta: paginationMeta(page, pageSize, all.length),
});

const matches = (parts: (string | null)[], q: string | undefined) =>
  !q || parts.join(' ').toLowerCase().includes(q.toLowerCase());

// ---------- Overview and orders ----------

const DAY = 86_400_000;
/** The calendar day in Lebanon, as 2026-12-17. */
const dayOf = (time: string | number) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Beirut' }).format(new Date(time));

export function getDashboard(): Dashboard {
  const orders = allOrders();
  const counted = orders.filter((o) => o.status !== 'CANCELLED' && o.status !== 'RETURNED');
  const salesOf = (some: Order[]) => some.reduce((sum, o) => sum + o.total, 0);
  // The 30 days that ended `ago` days back, oldest first
  const thirtyDays = (ago: number) =>
    Array.from({ length: 30 }, (_, i) => dayOf(Date.now() - (ago + 29 - i) * DAY));

  const before = thirtyDays(30);
  return {
    days: thirtyDays(0).map((date) => {
      const placed = counted.filter((o) => dayOf(o.createdAt) === date);
      return { date, orders: placed.length, sales: salesOf(placed) };
    }),
    previousSales: salesOf(counted.filter((o) => before.includes(dayOf(o.createdAt)))),
    statusCounts: Object.fromEntries(
      ORDER_STATUSES.map((status) => [status, orders.filter((o) => o.status === status).length]),
    ) as Record<OrderStatus, number>,
    recentOrders: orders.slice(0, 6),
  };
}

export const listOrders = (query: OrderListQuery): Paginated<Order> =>
  paginate(
    allOrders().filter(
      (o) =>
        (!query.status || o.status === query.status) &&
        matches(
          [o.orderNumber, o.addressSnapshot.fullName, o.addressSnapshot.phone, o.email],
          query.q,
        ),
    ),
    query,
  );

export function getOrder(id: string): AdminOrder {
  const order = allOrders().find((o) => o.id === id);
  if (!order) throw notFound();
  return order;
}

function moveOrder(
  id: string,
  status: OrderStatus,
  note: string | null,
  cancelReason: string | null = null,
): AdminOrder {
  const order = getOrder(id);
  if (!canTransition(order.status, status) || isSystemOnlyTransition(order.status, status)) {
    throw conflict(`Can't go from ${order.status} to ${status}`);
  }
  const moved: AdminOrder = {
    ...order,
    status,
    cancelReason,
    updatedAt: new Date().toISOString(),
    events: [...order.events, newEvent(status, note)],
    // Cash on delivery is paid at the door.
    payments: order.payments.map((p) => (status === 'DELIVERED' ? { ...p, status: 'PAID' } : p)),
  };
  replaceOrder(moved);
  return moved;
}

export function updateOrderStatus(id: string, input: UpdateOrderStatusInput): AdminOrder {
  const { status, note } = updateOrderStatusSchema.parse(input);
  return moveOrder(id, status, note || null);
}

export function cancelOrder(id: string, input: CancelOrderInput): AdminOrder {
  const { reason } = cancelOrderSchema.parse(input);
  return moveOrder(id, 'CANCELLED', null, reason);
}

// ---------- Products ----------

const idsWithin = (all: Category[], id: string): string[] => [
  id,
  ...all.filter((c) => c.parentId === id).flatMap((c) => idsWithin(all, c.id)),
];

const toSummary = (p: ProductDetail): AdminProductSummary => ({
  id: p.id,
  slug: p.slug,
  nameEn: p.nameEn,
  nameAr: p.nameAr,
  basePrice: p.basePrice,
  categoryId: p.categoryId,
  images: p.images.slice(0, 2),
  inStock: p.inStock,
  isActive: p.isActive,
  updatedAt: p.updatedAt,
});

export function listProducts(query: AdminProductListQuery): Paginated<AdminProductSummary> {
  const catalog = readCatalog();
  const root = catalog.categories.find((c) => c.slug === query.category);
  const ids = root && idsWithin(catalog.categories, root.id);
  const found = catalog.products
    .filter(
      (p) =>
        (!query.category || ids?.includes(p.categoryId)) &&
        (query.isActive === undefined || p.isActive === query.isActive) &&
        matches([p.nameEn, p.nameAr, p.slug, ...p.variants.map((v) => v.sku)], query.q),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return paginate(found.map(toSummary), query);
}

function findProduct(catalog: Catalog, id: string): ProductDetail {
  const product = catalog.products.find((p) => p.id === id);
  if (!product) throw notFound();
  return product;
}

export const getProduct = (id: string) => findProduct(readCatalog(), id);

function refuseDuplicates({ products: all }: Catalog) {
  const unique = (values: string[]) => new Set(values).size === values.length;
  const ok =
    unique(all.map((p) => p.slug)) &&
    unique(all.flatMap((p) => p.variants.map((v) => v.sku))) &&
    all.every((p) => unique(p.variants.map((v) => `${v.color}|${v.size}`)));
  if (!ok) throw conflict('Already in use');
}

/** Changes one product, then checks and tidies it the way the database would. */
const changeProduct = (id: string, change: (product: ProductDetail) => void) =>
  changeCatalog((catalog) => {
    const product = findProduct(catalog, id);
    change(product);
    refuseDuplicates(catalog);
    product.inStock = product.variants.some((v) => v.isActive && v.availableQuantity > 0);
    product.images.sort((a, b) => a.sortOrder - b.sortOrder);
    product.updatedAt = new Date().toISOString();
    return product;
  });

function newVariant(input: CreateVariantInput): Variant {
  const { initialStock, ...variant } = createVariantSchema.parse(input);
  return { ...variant, id: newId(), availableQuantity: initialStock };
}

export function createProduct(input: CreateProductInput): ProductDetail {
  const { variants, images: _images, ...fields } = createProductSchema.parse(input);
  const now = new Date().toISOString();
  const built = variants.map(newVariant);
  return changeCatalog((catalog) => {
    const product: ProductDetail = {
      ...fields,
      id: newId(),
      images: [],
      variants: built,
      inStock: built.some((v) => v.isActive && v.availableQuantity > 0),
      createdAt: now,
      updatedAt: now,
    };
    catalog.products.push(product);
    refuseDuplicates(catalog);
    return product;
  });
}

/** Like the API: the shape of the PIN and reason is checked first, then the PIN itself. */
function checkGuard(guard: ChangeGuard): void {
  verifyMockPin(changeGuardSchema.parse(guard).pin);
}

export const updateProduct = (id: string, input: UpdateProductInput, guard: ChangeGuard) => {
  checkGuard(guard);
  return changeProduct(id, (product) => Object.assign(product, updateProductSchema.parse(input)));
};

export const deleteProduct = (id: string, guard: ChangeGuard): void => {
  checkGuard(guard);
  changeCatalog((catalog) => {
    findProduct(catalog, id);
    catalog.products = catalog.products.filter((p) => p.id !== id);
  });
};

export const addVariant = (id: string, input: CreateVariantInput) =>
  changeProduct(id, (product) => product.variants.push(newVariant(input)));

export const updateVariant = (
  id: string,
  variantId: string,
  input: UpdateVariantInput,
  guard: ChangeGuard,
) => {
  checkGuard(guard);
  return changeProduct(id, (product) => {
    const variant = product.variants.find((v) => v.id === variantId);
    if (!variant) throw notFound();
    Object.assign(variant, updateVariantSchema.parse(input));
  });
};

export const deleteVariant = (id: string, variantId: string, guard: ChangeGuard) => {
  checkGuard(guard);
  return changeProduct(id, (product) => {
    if (product.variants.length === 1) throw conflict('A product needs at least one variant');
    product.variants = product.variants.filter((v) => v.id !== variantId);
    for (const image of product.images) if (image.variantId === variantId) image.variantId = null;
  });
};

/** Shrinks the photo, since browser storage only holds a few megabytes. */
async function toDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new ApiRequestError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Not an image');
  });
  const scale = Math.min(1, 700 / bitmap.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.75);
}

export async function uploadImage(id: string, file: File): Promise<ProductDetail> {
  const url = await toDataUrl(file);
  return changeProduct(id, ({ images }) => {
    const sortOrder = Math.max(-1, ...images.map((i) => i.sortOrder)) + 1;
    images.push({ id: newId(), url, altEn: null, altAr: null, sortOrder, variantId: null });
  });
}

export const updateImage = (
  id: string,
  imageId: string,
  input: UpdateProductImageInput,
  guard: ChangeGuard,
) => {
  checkGuard(guard);
  return changeProduct(id, ({ images }) => {
    const image = images.find((i) => i.id === imageId);
    if (!image) throw notFound();
    Object.assign(image, updateProductImageSchema.parse(input));
  });
};

export const deleteImage = (id: string, imageId: string, guard: ChangeGuard) => {
  checkGuard(guard);
  return changeProduct(id, (product) => {
    product.images = product.images.filter((i) => i.id !== imageId);
  });
};

// ---------- Categories ----------

export function getCategories(): CategoryNode[] {
  const all = readCatalog().categories;
  const under = (parentId: string | null): CategoryNode[] =>
    all
      .filter((c) => c.parentId === parentId)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.nameEn.localeCompare(b.nameEn))
      .map((c) => ({ ...c, children: under(c.id) }));
  return under(null);
}

export const saveCategory = (input: CreateCategoryInput, id?: string): void =>
  changeCatalog(({ categories: all }) => {
    if (id) {
      const category = all.find((c) => c.id === id);
      if (!category) throw notFound();
      const patch = updateCategorySchema.parse(input);
      if (patch.parentId && idsWithin(all, id).includes(patch.parentId)) {
        throw new ApiRequestError(400, 'BAD_REQUEST', "A category can't be moved inside itself");
      }
      Object.assign(category, patch);
    } else {
      all.push({ ...createCategorySchema.parse(input), id: newId() });
    }
    if (new Set(all.map((c) => c.slug)).size < all.length) throw conflict('Already in use');
  });

export const deleteCategory = (id: string): void =>
  changeCatalog((catalog) => {
    if (catalog.categories.some((c) => c.parentId === id)) {
      throw conflict('Move or delete its subcategories first');
    }
    if (catalog.products.some((p) => p.categoryId === id)) {
      throw conflict('Move or delete its products first');
    }
    catalog.categories = catalog.categories.filter((c) => c.id !== id);
  });

// ---------- Stock ----------

const toItems = ({ products: all, reserved }: Catalog): InventoryItem[] =>
  all.flatMap((product) =>
    product.variants.map((variant) => ({
      variantId: variant.id,
      sku: variant.sku,
      size: variant.size,
      color: variant.color,
      product: {
        id: product.id,
        slug: product.slug,
        nameEn: product.nameEn,
        nameAr: product.nameAr,
      },
      isActive: variant.isActive && product.isActive,
      quantity: variant.availableQuantity + (reserved[variant.id] ?? 0),
      reservedQuantity: reserved[variant.id] ?? 0,
      availableQuantity: variant.availableQuantity,
    })),
  );

export function listInventory(query: InventoryListQuery): Paginated<InventoryItem> {
  const items = toItems(readCatalog())
    .filter(
      (i) =>
        (query.maxAvailable === undefined || i.availableQuantity <= query.maxAvailable) &&
        matches([i.sku, i.color, i.product.nameEn, i.product.nameAr], query.q),
    )
    .sort((a, b) => a.availableQuantity - b.availableQuantity || a.sku.localeCompare(b.sku));
  return paginate(items, query);
}

function getItem(variantId: string): InventoryItem {
  const item = toItems(readCatalog()).find((i) => i.variantId === variantId);
  if (!item) throw notFound();
  return item;
}

export function updateInventory(
  variantId: string,
  input: UpdateInventoryInput,
  pin: string,
): InventoryItem {
  const { quantity, adjustment = 0 } = updateInventorySchema.parse(input);
  verifyMockPin(pin);
  const item = getItem(variantId);
  const next = quantity ?? item.quantity + adjustment;
  if (next < item.reservedQuantity) throw conflict('Not enough in stock');
  changeProduct(item.product.id, ({ variants }) => {
    for (const variant of variants) {
      if (variant.id === variantId) variant.availableQuantity = next - item.reservedQuantity;
    }
  });
  return getItem(variantId);
}

// ---------- Order editing (PIN-protected) ----------

function recalc(order: AdminOrder): AdminOrder {
  const subtotal = order.items.reduce((s, i) => s + i.lineTotal, 0);
  return {
    ...order,
    subtotal,
    total: subtotal + order.shippingFee,
    updatedAt: new Date().toISOString(),
  };
}

function guardEdit(order: AdminOrder) {
  if (!['PENDING', 'CONFIRMED'].includes(order.status)) {
    throw conflict(`Can't edit a ${order.status} order`);
  }
}

export function deleteOrderItem(orderId: string, itemId: string, pin: string): AdminOrder {
  if (pin !== currentPin()) throw wrongPin();
  const order = getOrder(orderId);
  guardEdit(order);
  if (order.items.length <= 1) throw conflict('An order needs at least one piece');
  const remaining = order.items.filter((i) => i.id !== itemId);
  if (remaining.length === order.items.length) throw notFound();
  const updated = recalc({ ...order, items: remaining });
  replaceOrder(updated);
  return updated;
}

export function updateOrderItemQty(
  orderId: string,
  itemId: string,
  quantity: number,
  pin: string,
): AdminOrder {
  if (pin !== currentPin()) throw wrongPin();
  if (quantity < 1) throw conflict('Quantity must be at least 1');
  const order = getOrder(orderId);
  guardEdit(order);
  const updatedItems = order.items.map((item) =>
    item.id === itemId ? { ...item, quantity, lineTotal: item.unitPrice * quantity } : item,
  );
  if (updatedItems.every((i) => i.id !== itemId)) throw notFound();
  const updated = recalc({ ...order, items: updatedItems });
  replaceOrder(updated);
  return updated;
}

// ---------- Returns ----------

const RETURNS_KEY = 'khamara-mock-returns';
const readReturns = () => load<Return[]>(RETURNS_KEY, () => []);
const writeReturns = (r: Return[]) => save(RETURNS_KEY, r);

export function listReturns(orderId: string): Return[] {
  return readReturns().filter((r) => r.orderId === orderId);
}

export function createReturn(input: CreateReturnInput): Return {
  const { orderId, orderItemId, quantity, reason } = createReturnSchema.parse(input);
  const order = getOrder(orderId);
  const item = order.items.find((i) => i.id === orderItemId);
  if (!item) throw notFound();
  if (quantity > item.quantity) throw conflict('More than ordered');
  const now = new Date().toISOString();
  const ret: Return = {
    id: newId(),
    orderId,
    orderItemId,
    quantity,
    reason,
    status: 'REQUESTED',
    refundAmount: null,
    createdAt: now,
    updatedAt: now,
  };
  writeReturns([...readReturns(), ret]);
  return ret;
}

export function updateReturn(id: string, input: UpdateReturnInput): Return {
  const returns = readReturns();
  const ret = returns.find((r) => r.id === id);
  if (!ret) throw notFound();
  const { status, pin, refundAmount } = updateReturnSchema.parse(input);
  if (!canTransitionReturn(ret.status, status))
    throw conflict(`Can't go from ${ret.status} to ${status}`);
  if (returnRequiresPin(status) && pin !== currentPin()) throw wrongPin();
  const updated: Return = {
    ...ret,
    status,
    refundAmount: refundAmount ?? ret.refundAmount,
    updatedAt: new Date().toISOString(),
  };
  writeReturns(returns.map((r) => (r.id === id ? updated : r)));
  return updated;
}

// ---------- Manual order creation ----------

export type ManualOrderInput = {
  /** If set, attach to an account order; otherwise guest. */
  customerId?: string;
  guest?: { fullName: string; phone: string; email?: string };
  address: { region: LebanonRegion; city: string; line1: string };
  shippingZoneId: string;
  items: { variantId: string; quantity: number }[];
  notes?: string;
};

export function adminCreateOrder(input: ManualOrderInput): AdminOrder {
  const { customerId, guest, address, shippingZoneId, items: lines, notes } = input;
  if (!lines.length) throw conflict('No pieces');
  const zone = shippingZones.find((z) => z.id === shippingZoneId);
  if (!zone || !zone.regions.includes(address.region)) throw conflict('No zone');

  const catalog = readCatalog();
  const orderItems = lines.map(({ variantId, quantity }) => {
    const product = catalog.products.find((p) => p.variants.some((v) => v.id === variantId));
    const variant = product?.variants.find((v) => v.id === variantId);
    if (!product || !variant) throw notFound();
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

  const subtotal = orderItems.reduce((s, i) => s + i.lineTotal, 0);
  const total = subtotal + zone.fee;
  const now = new Date().toISOString();

  let contact: { fullName: string; phone: string };
  let email: string | null = null;

  if (customerId) {
    const detail = getCustomerDetail(customerId);
    contact = { fullName: detail.profile.fullName, phone: detail.profile.phone ?? '' };
    email = detail.profile.email ?? null;
  } else if (guest) {
    contact = { fullName: guest.fullName, phone: guest.phone };
    email = guest.email ?? null;
  } else {
    throw conflict('Customer required');
  }

  const order: AdminOrder = {
    id: newId(),
    orderNumber: nextOrderNumber(),
    status: 'PENDING',
    currency: DEFAULT_CURRENCY,
    subtotal,
    shippingFee: zone.fee,
    total,
    addressSnapshot: {
      label: 'Home',
      line2: null,
      ...address,
      fullName: contact.fullName,
      phone: contact.phone,
    },
    notes: notes ?? null,
    items: orderItems,
    payments: [{ id: newId(), method: 'COD', status: 'PENDING', amount: total, reference: null }],
    createdAt: now,
    updatedAt: now,
    email,
    cancelReason: null,
    events: [{ id: newId(), toStatus: 'PENDING', note: 'Created by admin', createdAt: now }],
  };

  storeGuestOrder(order);
  return order;
}

// ---------- Customers ----------

export { listCustomerSummaries, getCustomerDetail };

export function adjustLoyaltyPoints(userId: string, input: AdjustPointsInput): LoyaltyCard {
  return adjustCustomerPoints(userId, input);
}

// ---------- Shipping zones ----------

const ZONES_KEY = 'khamara-mock-shipping';
const readZones = () =>
  load<AdminShippingZone[]>(ZONES_KEY, () =>
    shippingZones.map((zone, sortOrder) => ({ ...zone, isActive: true, sortOrder })),
  );

const refused = (code: string, message: string) => new ApiRequestError(409, code, message);

/** Checkout needs somewhere to deliver to, so the last active zone has to stay. */
const needsAnotherActive = (zones: AdminShippingZone[], id: string) =>
  !zones.some((z) => z.isActive && z.id !== id);

export const getShippingZones = (): AdminShippingZone[] =>
  readZones().sort((a, b) => a.sortOrder - b.sortOrder);

export function createShippingZone(input: CreateShippingZoneInput): void {
  const zones = readZones();
  const sortOrder = Math.max(-1, ...zones.map((z) => z.sortOrder)) + 1;
  zones.push({ ...createShippingZoneSchema.parse(input), id: newId(), isActive: true, sortOrder });
  save(ZONES_KEY, zones);
}

export function updateShippingZone(id: string, input: UpdateShippingZoneInput): void {
  const zones = readZones();
  const zone = zones.find((z) => z.id === id);
  if (!zone) throw notFound();
  const patch = updateShippingZoneSchema.parse(input);
  if (patch.isActive === false && zone.isActive && needsAnotherActive(zones, id)) {
    throw refused('LAST_ZONE', 'At least one shipping zone has to stay active');
  }
  Object.assign(zone, patch);
  save(ZONES_KEY, zones);
}

export function deleteShippingZone(id: string): void {
  const zones = readZones();
  const zone = zones.find((z) => z.id === id);
  if (!zone) throw notFound();
  if (zone.isActive && needsAnotherActive(zones, id)) {
    throw refused('LAST_ZONE', 'At least one shipping zone has to stay active');
  }
  // The mock keeps no zone on its orders, so a zone counts as used when one was sent to its regions.
  if (allOrders().some((o) => zone.regions.includes(o.addressSnapshot.region))) {
    throw refused('ZONE_IN_USE', 'Orders used this zone. Switch it off instead');
  }
  save(
    ZONES_KEY,
    zones.filter((z) => z.id !== id),
  );
}

// ---------- Store settings ----------

const SETTINGS_KEY = 'khamara-mock-settings';
const readSettings = () =>
  load<StoreSettings>(SETTINGS_KEY, () => ({
    storeName: 'Khamara',
    cartHoldMinutes: 15,
    loyaltyPointsPerUsd: 1,
    defaultLocale: 'ar',
    updatedAt: new Date().toISOString(),
  }));

export const getSettings = (): StoreSettings => readSettings();

export function updateSettings(input: UpdateSettingsInput): StoreSettings {
  const next = {
    ...readSettings(),
    ...updateSettingsSchema.parse(input),
    updatedAt: new Date().toISOString(),
  };
  save(SETTINGS_KEY, next);
  return next;
}

// ---------- Audit log ----------

/** Newest first, with the API's filters: `action` matches the start, `to` is inclusive. */
export function listAuditLog(query: AuditLogQuery): Paginated<AuditEntry> {
  const { page, pageSize, entity, entityId, adminId, action, from, to } =
    auditLogQuerySchema.parse(query);
  const found = auditLog()
    .filter(
      (e) =>
        (!entity || e.entity === entity) &&
        (!entityId || e.entityId === entityId) &&
        (!adminId || e.admin?.id === adminId) &&
        (!action || e.action.startsWith(action)) &&
        (!from || e.createdAt >= new Date(from).toISOString()) &&
        (!to || e.createdAt <= new Date(to).toISOString()),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return paginate(found, { page, pageSize });
}
