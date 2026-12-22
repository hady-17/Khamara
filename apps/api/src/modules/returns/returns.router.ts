import {
  createReturnSchema,
  idParamsSchema,
  returnListQuerySchema,
  updateReturnSchema,
  type ApiSuccess,
  type Return,
} from '@abaya/shared';
import { Router, type RequestHandler } from 'express';
import { actorFrom } from '../../lib/audit';
import { requirePermission } from '../../middleware/rbac';
import { validate, validated } from '../../middleware/validate';
import * as service from './returns.service';

/** /api/admin/returns, mounted by admin.router. */
export const returnsRouter = Router();

const list: RequestHandler = async (req, res) => {
  const { orderId } = validated<typeof returnListQuerySchema>(req, 'query');
  const data = await service.listReturns(orderId);
  res.json({ data } satisfies ApiSuccess<Return[]>);
};

const create: RequestHandler = async (req, res) => {
  const body = validated<typeof createReturnSchema>(req, 'body');
  const data = await service.createReturn(body, actorFrom(req));
  res.status(201).json({ data } satisfies ApiSuccess<Return>);
};

const update: RequestHandler = async (req, res) => {
  const { id } = validated<typeof idParamsSchema>(req, 'params');
  const body = validated<typeof updateReturnSchema>(req, 'body');
  const data = await service.updateReturn(id, body, actorFrom(req));
  res.json({ data } satisfies ApiSuccess<Return>);
};

returnsRouter.get(
  '/',
  requirePermission('returns:read'),
  validate({ query: returnListQuerySchema }),
  list,
);
returnsRouter.post(
  '/',
  requirePermission('returns:write'),
  validate({ body: createReturnSchema }),
  create,
);
returnsRouter.patch(
  '/:id',
  requirePermission('returns:write'),
  validate({ params: idParamsSchema, body: updateReturnSchema }),
  update,
);
