import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type {
  AdminShippingZone,
  AuditEntry,
  Paginated,
  Profile,
  StoreSettings,
} from '@abaya/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { verifyAccessToken } from '../lib/access-token';
import { HttpError } from '../lib/http-error';
import * as audit from '../modules/audit/audit.service';
import * as settings from '../modules/settings/settings.service';
import * as shipping from '../modules/shipping/shipping.admin.service';
import { loadUser } from '../modules/user/user.service';

vi.mock('../lib/access-token');
vi.mock('../modules/user/user.service');
vi.mock('../modules/audit/audit.service');
vi.mock('../modules/settings/settings.service');
vi.mock('../modules/shipping/shipping.admin.service');

const ID = '7d0f3c52-6a0b-4b58-9a3e-0d6c3c1f2a11';
const ZONE_ID = '7d0f3c52-6a0b-4b58-9a3e-000000000001';

const user = (permissions: string[]): Profile => ({
  id: ID,
  email: null,
  phone: null,
  fullName: 'Admin',
  preferredLocale: 'ar',
  permissions,
});
const zone: AdminShippingZone = {
  id: ZONE_ID,
  nameEn: 'Beirut',
  nameAr: 'بيروت',
  regions: ['Beirut'],
  fee: 300,
  estDays: 1,
  isActive: true,
  sortOrder: 0,
};
const config: StoreSettings = {
  storeName: '3abaya',
  cartHoldMinutes: 15,
  loyaltyPointsPerUsd: 1,
  defaultLocale: 'ar',
  updatedAt: '2026-12-23T00:00:00.000Z',
};
const entry: AuditEntry = {
  id: ZONE_ID,
  action: 'order.cancel',
  entity: 'order',
  entityId: 'o1',
  before: { status: 'PENDING' },
  after: { status: 'CANCELLED' },
  admin: { id: ID, fullName: 'Admin' },
  ip: null,
  requestId: null,
  createdAt: '2026-12-23T00:00:00.000Z',
};
const page: Paginated<AuditEntry> = {
  data: [entry],
  meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
};

let server: Server;
const send = async (method: string, path: string, body?: object) => {
  const { port } = server.address() as AddressInfo;
  const res = await fetch(`http://127.0.0.1:${port}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer t' },
    body: body && JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: (text ? JSON.parse(text) : null) as unknown };
};

beforeAll(async () => {
  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
});
afterAll(() => new Promise((resolve) => server.close(resolve)));
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(verifyAccessToken).mockResolvedValue({ userId: ID, email: null, metadata: {} });
  vi.mocked(loadUser).mockResolvedValue(user(['shipping:write', 'settings:write', 'audit:read']));
  vi.mocked(shipping.listZones).mockResolvedValue([zone]);
  vi.mocked(shipping.createZone).mockResolvedValue(zone);
  vi.mocked(shipping.updateZone).mockResolvedValue(zone);
  vi.mocked(shipping.deleteZone).mockResolvedValue();
  vi.mocked(settings.getSettings).mockResolvedValue(config);
  vi.mocked(settings.updateSettings).mockResolvedValue(config);
  vi.mocked(audit.listAuditLog).mockResolvedValue(page);
});

describe('/admin/shipping-zones', () => {
  const body = { nameEn: 'South', nameAr: 'الجنوب', regions: ['South'], fee: 500, estDays: 3 };

  it('lists every zone, switched off ones too', async () => {
    const res = await send('GET', '/admin/shipping-zones');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: [zone] });
  });

  it('needs shipping:read to list and shipping:write to change', async () => {
    vi.mocked(loadUser).mockResolvedValue(user(['shipping:read']));
    expect((await send('GET', '/admin/shipping-zones')).status).toBe(200);
    expect((await send('POST', '/admin/shipping-zones', body)).status).toBe(403);
    expect((await send('PATCH', `/admin/shipping-zones/${ZONE_ID}`, { fee: 1 })).status).toBe(403);
    expect((await send('DELETE', `/admin/shipping-zones/${ZONE_ID}`)).status).toBe(403);
    vi.mocked(loadUser).mockResolvedValue(user([]));
    expect((await send('GET', '/admin/shipping-zones')).status).toBe(403);
  });

  it('creates a zone', async () => {
    expect((await send('POST', '/admin/shipping-zones', body)).status).toBe(201);
    expect(shipping.createZone).toHaveBeenCalledOnce();
  });

  it.each([
    ['no regions', { ...body, regions: [] }],
    ['an unknown region', { ...body, regions: ['Mars'] }],
    ['a negative fee', { ...body, fee: -1 }],
    ['an empty name', { ...body, nameEn: '' }],
  ])('refuses a zone with %s', async (_name, bad) => {
    expect((await send('POST', '/admin/shipping-zones', bad)).status).toBe(400);
    expect(shipping.createZone).not.toHaveBeenCalled();
  });

  it('changes only what was sent, including switching it off', async () => {
    const res = await send('PATCH', `/admin/shipping-zones/${ZONE_ID}`, { isActive: false });
    expect(res.status).toBe(200);
    expect(vi.mocked(shipping.updateZone).mock.calls[0]?.[1]).toEqual({ isActive: false });
  });

  it('passes on "the last active zone" and "in use" as 409', async () => {
    vi.mocked(shipping.updateZone).mockRejectedValue(
      new HttpError(409, 'LAST_ZONE', 'At least one shipping zone has to stay active'),
    );
    expect(
      (await send('PATCH', `/admin/shipping-zones/${ZONE_ID}`, { isActive: false })).status,
    ).toBe(409);
    vi.mocked(shipping.deleteZone).mockRejectedValue(new HttpError(409, 'ZONE_IN_USE', 'x'));
    expect((await send('DELETE', `/admin/shipping-zones/${ZONE_ID}`)).status).toBe(409);
  });

  it('removes a zone with 204', async () => {
    expect((await send('DELETE', `/admin/shipping-zones/${ZONE_ID}`)).status).toBe(204);
  });
});

describe('/admin/settings', () => {
  it('needs settings:read', async () => {
    vi.mocked(loadUser).mockResolvedValue(user([]));
    expect((await send('GET', '/admin/settings')).status).toBe(403);
  });

  it('reads and changes the settings', async () => {
    expect((await send('GET', '/admin/settings')).body).toEqual({ data: config });
    const res = await send('PATCH', '/admin/settings', { cartHoldMinutes: 30 });
    expect(res.status).toBe(200);
    expect(vi.mocked(settings.updateSettings).mock.calls[0]?.[0]).toEqual({ cartHoldMinutes: 30 });
  });

  it('needs settings:write to change them', async () => {
    vi.mocked(loadUser).mockResolvedValue(user(['settings:read']));
    expect((await send('PATCH', '/admin/settings', { cartHoldMinutes: 30 })).status).toBe(403);
  });

  it.each([
    ['a hold of 0 minutes', { cartHoldMinutes: 0 }],
    ['a hold over a day', { cartHoldMinutes: 1441 }],
    ['negative points', { loyaltyPointsPerUsd: -1 }],
    ['half a point', { loyaltyPointsPerUsd: 0.5 }],
    ['an unknown language', { defaultLocale: 'fr' }],
    ['an empty name', { storeName: '' }],
  ])('refuses %s', async (_name, bad) => {
    expect((await send('PATCH', '/admin/settings', bad)).status).toBe(400);
    expect(settings.updateSettings).not.toHaveBeenCalled();
  });
});

describe('GET /admin/audit-log', () => {
  it('needs audit:read', async () => {
    vi.mocked(loadUser).mockResolvedValue(user([]));
    expect((await send('GET', '/admin/audit-log')).status).toBe(403);
  });

  it('returns a page of entries', async () => {
    const res = await send('GET', '/admin/audit-log');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: page });
  });

  it('passes the filters on', async () => {
    const res = await send(
      'GET',
      `/admin/audit-log?entity=order&action=order.&adminId=${ID}&from=2026-12-01T00:00:00Z&page=2`,
    );
    expect(res.status).toBe(200);
    expect(vi.mocked(audit.listAuditLog).mock.calls[0]?.[0]).toMatchObject({
      entity: 'order',
      action: 'order.',
      adminId: ID,
      from: '2026-12-01T00:00:00Z',
      page: 2,
    });
  });

  it.each([
    ['an admin id that is not an id', 'adminId=nope'],
    ['a date that is not a date', 'from=yesterday'],
    ['page 0', 'page=0'],
  ])('refuses %s', async (_name, query) => {
    expect((await send('GET', `/admin/audit-log?${query}`)).status).toBe(400);
    expect(audit.listAuditLog).not.toHaveBeenCalled();
  });
});
