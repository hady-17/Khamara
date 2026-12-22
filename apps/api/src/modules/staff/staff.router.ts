import {
  grantRoleSchema,
  idParamsSchema,
  pinOnlySchema,
  updateStaffSchema,
  type ApiSuccess,
  type StaffMember,
} from '@abaya/shared';
import { Router, type RequestHandler } from 'express';
import { actorFrom } from '../../lib/audit';
import { requirePermission } from '../../middleware/rbac';
import { validate, validated } from '../../middleware/validate';
import * as service from './staff.service';

/** /api/admin/users: accounts that have a role. Mounted by admin.router. */
export const staffRouter = Router();

const list: RequestHandler = async (_req, res) => {
  res.json({ data: await service.listStaff() } satisfies ApiSuccess<StaffMember[]>);
};

const grant: RequestHandler = async (req, res) => {
  const data = await service.grantRole(
    validated<typeof grantRoleSchema>(req, 'body'),
    actorFrom(req),
  );
  res.status(201).json({ data } satisfies ApiSuccess<StaffMember>);
};

const update: RequestHandler = async (req, res) => {
  const { id } = validated<typeof idParamsSchema>(req, 'params');
  const body = validated<typeof updateStaffSchema>(req, 'body');
  const data = await service.updateStaff(id, body, actorFrom(req));
  res.json({ data } satisfies ApiSuccess<StaffMember>);
};

const revoke: RequestHandler = async (req, res) => {
  const { id } = validated<typeof idParamsSchema>(req, 'params');
  const { pin } = validated<typeof pinOnlySchema>(req, 'body');
  await service.revokeStaff(id, pin, actorFrom(req));
  res.status(204).end();
};

staffRouter.get('/', requirePermission('users:read'), list);
staffRouter.post('/', requirePermission('users:write'), validate({ body: grantRoleSchema }), grant);
staffRouter.patch(
  '/:id',
  requirePermission('users:write'),
  validate({ params: idParamsSchema, body: updateStaffSchema }),
  update,
);
staffRouter.delete(
  '/:id',
  requirePermission('users:write'),
  validate({ params: idParamsSchema, body: pinOnlySchema }),
  revoke,
);
