import type {
  AdminBundle,
  AdminOrder,
  ChangeGuard,
  CreateBundleInput,
  CreateRoleInput,
  GrantRoleInput,
  Role,
  StaffMember,
  UpdateRoleInput,
  UpdateStaffInput,
  AuditEntry,
  AuditLogQuery,
  AdminShippingZone,
  CreateShippingZoneInput,
  StoreSettings,
  UpdateSettingsInput,
  UpdateShippingZoneInput,
  CustomerDetail,
  CustomerSummary,
  Dashboard,
  ManualOrderInput,
  SetPinInput,
  OrderEvent,
  LoyaltyCard,
  AdminProductListQuery,
  AdminProductSummary,
  AdjustPointsInput,
  ApiSuccess,
  CancelOrderInput,
  Category,
  CategoryNode,
  CreateCategoryInput,
  CreateProductInput,
  CreateReturnInput,
  CreateVariantInput,
  InventoryItem,
  InventoryListQuery,
  Order,
  OrderListQuery,
  Paginated,
  ProductDetail,
  Return,
  UpdateInventoryInput,
  UpdateOrderStatusInput,
  UpdateProductImageInput,
  UpdateProductInput,
  UpdateReturnInput,
  UpdateVariantInput,
} from '@abaya/shared';
export type { CustomerDetail, CustomerSummary, ManualOrderInput };
import { authed } from './account';
import { toQuery, USE_MOCK } from './api';
import { useAuthStore } from '../stores/authStore';

// Everything the admin screens load and change. Browser only.

const mocks = () => import('../mocks/admin');
const teamMocks = () => import('../mocks/team');
const bundleMocks = () => import('../mocks/bundles');

/** Who is signed in. The mock has no tokens to tell it. */
const actor = () => {
  const user = useAuthStore.getState().session?.user;
  return { id: user?.id ?? '', permissions: user?.permissions ?? [] };
};
const send = (method: 'POST' | 'PATCH' | 'PUT' | 'DELETE', body: unknown) => ({
  method,
  body: JSON.stringify(body),
});
const data = async <T>(reply: Promise<ApiSuccess<T>>) => (await reply).data;

// ---------- Overview and orders ----------

export type { AdminOrder, Dashboard, OrderEvent };

export async function getDashboard(): Promise<Dashboard> {
  if (USE_MOCK) return (await mocks()).getDashboard();
  return data(authed('/admin/dashboard'));
}

export async function listOrders(query: OrderListQuery): Promise<Paginated<Order>> {
  if (USE_MOCK) return (await mocks()).listOrders(query);
  return authed(`/admin/orders?${toQuery(query)}`);
}

export async function getOrder(id: string): Promise<AdminOrder> {
  if (USE_MOCK) return (await mocks()).getOrder(id);
  return data(authed(`/admin/orders/${id}`));
}

export async function updateOrderStatus(
  id: string,
  input: UpdateOrderStatusInput,
): Promise<AdminOrder> {
  if (USE_MOCK) return (await mocks()).updateOrderStatus(id, input);
  return data(authed(`/admin/orders/${id}/status`, send('PATCH', input)));
}

export async function cancelOrder(id: string, input: CancelOrderInput): Promise<AdminOrder> {
  if (USE_MOCK) return (await mocks()).cancelOrder(id, input);
  return data(authed(`/admin/orders/${id}/cancel`, send('POST', input)));
}

// ---------- Products ----------
// Every change answers with the whole product, so a screen can replace its copy.

export async function listAdminProducts(
  query: AdminProductListQuery,
): Promise<Paginated<AdminProductSummary>> {
  if (USE_MOCK) return (await mocks()).listProducts(query);
  return authed(`/admin/products?${toQuery(query)}`);
}

export async function getAdminProduct(id: string): Promise<ProductDetail> {
  if (USE_MOCK) return (await mocks()).getProduct(id);
  return data(authed(`/admin/products/${id}`));
}

export async function createProduct(input: CreateProductInput): Promise<ProductDetail> {
  if (USE_MOCK) return (await mocks()).createProduct(input);
  return data(authed('/admin/products', send('POST', input)));
}

// Changing or removing what already exists takes the admin's PIN and a reason (`guard`).
// Adding something new doesn't.

export async function updateProduct(
  id: string,
  input: UpdateProductInput,
  guard: ChangeGuard,
): Promise<ProductDetail> {
  if (USE_MOCK) return (await mocks()).updateProduct(id, input, guard);
  return data(authed(`/admin/products/${id}`, send('PATCH', { ...input, ...guard })));
}

export async function deleteProduct(id: string, guard: ChangeGuard): Promise<void> {
  if (USE_MOCK) return (await mocks()).deleteProduct(id, guard);
  await authed(`/admin/products/${id}`, send('DELETE', guard));
}

export async function addVariant(id: string, input: CreateVariantInput): Promise<ProductDetail> {
  if (USE_MOCK) return (await mocks()).addVariant(id, input);
  return data(authed(`/admin/products/${id}/variants`, send('POST', input)));
}

export async function updateVariant(
  id: string,
  variantId: string,
  input: UpdateVariantInput,
  guard: ChangeGuard,
): Promise<ProductDetail> {
  if (USE_MOCK) return (await mocks()).updateVariant(id, variantId, input, guard);
  return data(
    authed(`/admin/products/${id}/variants/${variantId}`, send('PATCH', { ...input, ...guard })),
  );
}

export async function deleteVariant(
  id: string,
  variantId: string,
  guard: ChangeGuard,
): Promise<ProductDetail> {
  if (USE_MOCK) return (await mocks()).deleteVariant(id, variantId, guard);
  return data(authed(`/admin/products/${id}/variants/${variantId}`, send('DELETE', guard)));
}

/** The request body is the file itself, not a form. */
export async function uploadImage(id: string, file: File): Promise<ProductDetail> {
  if (USE_MOCK) return (await mocks()).uploadImage(id, file);
  const headers = { 'Content-Type': file.type };
  return data(
    authed(`/admin/products/${id}/images/upload`, { method: 'POST', body: file, headers }),
  );
}

export async function updateImage(
  id: string,
  imageId: string,
  input: UpdateProductImageInput,
  guard: ChangeGuard,
): Promise<ProductDetail> {
  if (USE_MOCK) return (await mocks()).updateImage(id, imageId, input, guard);
  return data(
    authed(`/admin/products/${id}/images/${imageId}`, send('PATCH', { ...input, ...guard })),
  );
}

export async function deleteImage(
  id: string,
  imageId: string,
  guard: ChangeGuard,
): Promise<ProductDetail> {
  if (USE_MOCK) return (await mocks()).deleteImage(id, imageId, guard);
  return data(authed(`/admin/products/${id}/images/${imageId}`, send('DELETE', guard)));
}

// ---------- Categories ----------

export async function getAdminCategories(): Promise<CategoryNode[]> {
  if (USE_MOCK) return (await mocks()).getCategories();
  return data(authed('/admin/categories'));
}

/** Adds a category, or changes the one with this id. */
export async function saveCategory(input: CreateCategoryInput, id?: string): Promise<void> {
  if (USE_MOCK) return (await mocks()).saveCategory(input, id);
  await (id
    ? authed<ApiSuccess<Category>>(`/admin/categories/${id}`, send('PATCH', input))
    : authed<ApiSuccess<Category>>('/admin/categories', send('POST', input)));
}

export async function deleteCategory(id: string): Promise<void> {
  if (USE_MOCK) return (await mocks()).deleteCategory(id);
  await authed(`/admin/categories/${id}`, { method: 'DELETE' });
}

// ---------- Bundles ----------

/** Every bundle, switched off ones too. */
export async function listBundles(): Promise<AdminBundle[]> {
  if (USE_MOCK) return (await bundleMocks()).listBundles();
  return data(authed('/admin/bundles'));
}

/** Adds a bundle, or replaces the settings and products of the one with this id. */
export async function saveBundle(input: CreateBundleInput, id?: string): Promise<void> {
  if (USE_MOCK) {
    const mock = await bundleMocks();
    return id ? mock.updateBundle(id, input) : mock.createBundle(input);
  }
  await (id
    ? authed<ApiSuccess<AdminBundle>>(`/admin/bundles/${id}`, send('PATCH', input))
    : authed<ApiSuccess<AdminBundle>>('/admin/bundles', send('POST', input)));
}

export async function deleteBundle(id: string): Promise<void> {
  if (USE_MOCK) return (await bundleMocks()).deleteBundle(id);
  await authed(`/admin/bundles/${id}`, { method: 'DELETE' });
}

// ---------- Stock ----------

/** Lowest stock first. */
export async function listInventory(query: InventoryListQuery): Promise<Paginated<InventoryItem>> {
  if (USE_MOCK) return (await mocks()).listInventory(query);
  return authed(`/admin/inventory?${toQuery(query)}`);
}

export async function updateInventory(
  variantId: string,
  input: UpdateInventoryInput,
  pin: string,
): Promise<InventoryItem> {
  if (USE_MOCK) return (await mocks()).updateInventory(variantId, input, pin);
  return data(authed(`/admin/inventory/${variantId}`, send('PATCH', { ...input, pin })));
}

// ---------- Order editing (PIN-protected) ----------

export async function deleteOrderItem(
  orderId: string,
  itemId: string,
  pin: string,
): Promise<AdminOrder> {
  if (USE_MOCK) return (await mocks()).deleteOrderItem(orderId, itemId, pin);
  return data(
    authed(`/admin/orders/${orderId}/items/${itemId}`, {
      method: 'DELETE',
      body: JSON.stringify({ pin }),
    }),
  );
}

export async function updateOrderItemQty(
  orderId: string,
  itemId: string,
  quantity: number,
  pin: string,
): Promise<AdminOrder> {
  if (USE_MOCK) return (await mocks()).updateOrderItemQty(orderId, itemId, quantity, pin);
  return data(authed(`/admin/orders/${orderId}/items/${itemId}`, send('PATCH', { quantity, pin })));
}

// ---------- Returns ----------

export async function listReturns(orderId: string): Promise<Return[]> {
  if (USE_MOCK) return (await mocks()).listReturns(orderId);
  return data(authed(`/admin/returns?orderId=${orderId}`));
}

export async function createReturn(input: CreateReturnInput): Promise<Return> {
  if (USE_MOCK) return (await mocks()).createReturn(input);
  return data(authed('/admin/returns', send('POST', input)));
}

export async function updateReturn(id: string, input: UpdateReturnInput): Promise<Return> {
  if (USE_MOCK) return (await mocks()).updateReturn(id, input);
  return data(authed(`/admin/returns/${id}`, send('PATCH', input)));
}

// ---------- Manual order creation ----------

export async function adminCreateOrder(input: ManualOrderInput): Promise<AdminOrder> {
  if (USE_MOCK) return (await mocks()).adminCreateOrder(input);
  return data(authed('/admin/orders', send('POST', input)));
}

// ---------- Customers ----------

export async function listCustomers(q?: string): Promise<CustomerSummary[]> {
  if (USE_MOCK) return (await mocks()).listCustomerSummaries(q);
  return data(authed(`/admin/customers${q ? `?q=${encodeURIComponent(q)}` : ''}`));
}

export async function getCustomer(id: string): Promise<CustomerDetail> {
  if (USE_MOCK) return (await mocks()).getCustomerDetail(id);
  return data(authed(`/admin/customers/${id}`));
}

export async function adjustLoyaltyPoints(
  userId: string,
  input: AdjustPointsInput,
): Promise<LoyaltyCard> {
  if (USE_MOCK) return (await mocks()).adjustLoyaltyPoints(userId, input);
  return data(authed(`/admin/loyalty/${userId}/adjust`, send('POST', input)));
}

// ---------- Admin PIN ----------

/** Sets the signed-in admin's PIN, or changes it (then the current one is needed). */
export async function setAdminPin(input: SetPinInput): Promise<void> {
  if (USE_MOCK) return (await mocks()).setAdminPin(input);
  await authed('/admin/pin', send('PUT', input));
}

// ---------- Shipping zones and store settings ----------

export const getShippingZones = async (): Promise<AdminShippingZone[]> => {
  if (USE_MOCK) return (await mocks()).getShippingZones();
  return data(authed('/admin/shipping-zones'));
};

export async function createShippingZone(input: CreateShippingZoneInput): Promise<void> {
  if (USE_MOCK) return (await mocks()).createShippingZone(input);
  await authed('/admin/shipping-zones', send('POST', input));
}

export async function updateShippingZone(
  id: string,
  input: UpdateShippingZoneInput,
): Promise<void> {
  if (USE_MOCK) return (await mocks()).updateShippingZone(id, input);
  await authed(`/admin/shipping-zones/${id}`, send('PATCH', input));
}

export async function deleteShippingZone(id: string): Promise<void> {
  if (USE_MOCK) return (await mocks()).deleteShippingZone(id);
  await authed(`/admin/shipping-zones/${id}`, { method: 'DELETE' });
}

export async function getSettings(): Promise<StoreSettings> {
  if (USE_MOCK) return (await mocks()).getSettings();
  return data(authed('/admin/settings'));
}

export async function updateSettings(input: UpdateSettingsInput): Promise<StoreSettings> {
  if (USE_MOCK) return (await mocks()).updateSettings(input);
  return data(authed('/admin/settings', send('PATCH', input)));
}

// ---------- Audit log ----------

export async function listAuditLog(query: AuditLogQuery): Promise<Paginated<AuditEntry>> {
  if (USE_MOCK) return (await mocks()).listAuditLog(query);
  return authed(`/admin/audit-log?${toQuery(query)}`);
}

// ---------- Roles and admin accounts ----------
// Every change needs the signed-in admin's PIN.

export async function listRoles(): Promise<Role[]> {
  if (USE_MOCK) return (await teamMocks()).listRoles();
  return data(authed('/admin/roles'));
}

export async function createRole(input: CreateRoleInput): Promise<void> {
  if (USE_MOCK) return (await teamMocks()).createRole(input, actor());
  await authed('/admin/roles', send('POST', input));
}

export async function updateRole(id: string, input: UpdateRoleInput): Promise<void> {
  if (USE_MOCK) return (await teamMocks()).updateRole(id, input, actor());
  await authed(`/admin/roles/${id}`, send('PATCH', input));
}

export async function deleteRole(id: string, pin: string): Promise<void> {
  if (USE_MOCK) return (await teamMocks()).deleteRole(id, pin);
  await authed(`/admin/roles/${id}`, send('DELETE', { pin }));
}

export async function listStaff(): Promise<StaffMember[]> {
  if (USE_MOCK) return (await teamMocks()).listStaff();
  return data(authed('/admin/users'));
}

export async function grantRole(input: GrantRoleInput): Promise<void> {
  if (USE_MOCK) return (await teamMocks()).grantRole(input, actor());
  await authed('/admin/users', send('POST', input));
}

export async function updateStaff(id: string, input: UpdateStaffInput): Promise<void> {
  if (USE_MOCK) return (await teamMocks()).updateStaff(id, input, actor());
  await authed(`/admin/users/${id}`, send('PATCH', input));
}

export async function revokeStaff(id: string, pin: string): Promise<void> {
  if (USE_MOCK) return (await teamMocks()).revokeStaff(id, pin, actor());
  await authed(`/admin/users/${id}`, send('DELETE', { pin }));
}
