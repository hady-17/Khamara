import {
  adjustPointsSchema,
  customerListQuerySchema,
  idParamsSchema,
  userIdParamsSchema,
  type ApiSuccess,
  type CustomerDetail,
  type CustomerSummary,
  type LoyaltyCard,
} from '@abaya/shared';
import { Router, type RequestHandler } from 'express';
import { actorFrom } from '../../lib/audit';
import { requirePermission } from '../../middleware/rbac';
import { validate, validated } from '../../middleware/validate';
import { adjustPoints } from '../loyalty/loyalty.service';
import * as service from './customer.service';

/** /api/admin/customers and /api/admin/loyalty, mounted by admin.router. */
export const customerRouter = Router();
export const loyaltyAdminRouter = Router();

const list: RequestHandler = async (req, res) => {
  const { q } = validated<typeof customerListQuerySchema>(req, 'query');
  const data = await service.listCustomers(q);
  res.json({ data } satisfies ApiSuccess<CustomerSummary[]>);
};

const detail: RequestHandler = async (req, res) => {
  const { id } = validated<typeof idParamsSchema>(req, 'params');
  const data = await service.getCustomer(id);
  res.json({ data } satisfies ApiSuccess<CustomerDetail>);
};

const adjust: RequestHandler = async (req, res) => {
  const { userId } = validated<typeof userIdParamsSchema>(req, 'params');
  const body = validated<typeof adjustPointsSchema>(req, 'body');
  const data = await adjustPoints(userId, body, actorFrom(req));
  res.json({ data } satisfies ApiSuccess<LoyaltyCard>);
};

customerRouter.get(
  '/',
  requirePermission('customers:read'),
  validate({ query: customerListQuerySchema }),
  list,
);
customerRouter.get(
  '/:id',
  requirePermission('customers:read'),
  validate({ params: idParamsSchema }),
  detail,
);
loyaltyAdminRouter.post(
  '/:userId/adjust',
  requirePermission('loyalty:write'),
  validate({ params: userIdParamsSchema, body: adjustPointsSchema }),
  adjust,
);
