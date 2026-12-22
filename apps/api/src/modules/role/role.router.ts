import {
  createRoleSchema,
  idParamsSchema,
  pinOnlySchema,
  updateRoleSchema,
  type ApiSuccess,
  type Role,
} from '@abaya/shared';
import { Router, type RequestHandler } from 'express';
import { actorFrom } from '../../lib/audit';
import { requirePermission } from '../../middleware/rbac';
import { validate, validated } from '../../middleware/validate';
import * as service from './role.service';

/** /api/admin/roles, mounted by admin.router. */
export const roleRouter = Router();

const list: RequestHandler = async (_req, res) => {
  res.json({ data: await service.listRoles() } satisfies ApiSuccess<Role[]>);
};

const create: RequestHandler = async (req, res) => {
  const data = await service.createRole(
    validated<typeof createRoleSchema>(req, 'body'),
    actorFrom(req),
  );
  res.status(201).json({ data } satisfies ApiSuccess<Role>);
};

const update: RequestHandler = async (req, res) => {
  const { id } = validated<typeof idParamsSchema>(req, 'params');
  const body = validated<typeof updateRoleSchema>(req, 'body');
  res.json({ data: await service.updateRole(id, body, actorFrom(req)) } satisfies ApiSuccess<Role>);
};

const remove: RequestHandler = async (req, res) => {
  const { id } = validated<typeof idParamsSchema>(req, 'params');
  const { pin } = validated<typeof pinOnlySchema>(req, 'body');
  await service.deleteRole(id, pin, actorFrom(req));
  res.status(204).end();
};

roleRouter.get('/', requirePermission('roles:read'), list);
roleRouter.post(
  '/',
  requirePermission('roles:write'),
  validate({ body: createRoleSchema }),
  create,
);
roleRouter.patch(
  '/:id',
  requirePermission('roles:write'),
  validate({ params: idParamsSchema, body: updateRoleSchema }),
  update,
);
roleRouter.delete(
  '/:id',
  requirePermission('roles:write'),
  validate({ params: idParamsSchema, body: pinOnlySchema }),
  remove,
);
