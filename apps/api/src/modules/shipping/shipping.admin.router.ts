import {
  createShippingZoneSchema,
  idParamsSchema,
  updateShippingZoneSchema,
  type AdminShippingZone,
  type ApiSuccess,
} from '@abaya/shared';
import { Router, type RequestHandler } from 'express';
import { actorFrom } from '../../lib/audit';
import { requirePermission } from '../../middleware/rbac';
import { validate, validated } from '../../middleware/validate';
import * as service from './shipping.admin.service';

/** /api/admin/shipping-zones, mounted by admin.router. */
export const adminShippingRouter = Router();

const list: RequestHandler = async (_req, res) => {
  const data = await service.listZones();
  res.json({ data } satisfies ApiSuccess<AdminShippingZone[]>);
};

const create: RequestHandler = async (req, res) => {
  const body = validated<typeof createShippingZoneSchema>(req, 'body');
  const data = await service.createZone(body, actorFrom(req));
  res.status(201).json({ data } satisfies ApiSuccess<AdminShippingZone>);
};

const update: RequestHandler = async (req, res) => {
  const { id } = validated<typeof idParamsSchema>(req, 'params');
  const body = validated<typeof updateShippingZoneSchema>(req, 'body');
  const data = await service.updateZone(id, body, actorFrom(req));
  res.json({ data } satisfies ApiSuccess<AdminShippingZone>);
};

const remove: RequestHandler = async (req, res) => {
  const { id } = validated<typeof idParamsSchema>(req, 'params');
  await service.deleteZone(id, actorFrom(req));
  res.status(204).end();
};

adminShippingRouter.get('/', requirePermission('shipping:read'), list);
adminShippingRouter.post(
  '/',
  requirePermission('shipping:write'),
  validate({ body: createShippingZoneSchema }),
  create,
);
adminShippingRouter.patch(
  '/:id',
  requirePermission('shipping:write'),
  validate({ params: idParamsSchema, body: updateShippingZoneSchema }),
  update,
);
adminShippingRouter.delete(
  '/:id',
  requirePermission('shipping:write'),
  validate({ params: idParamsSchema }),
  remove,
);
