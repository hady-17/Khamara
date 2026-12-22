import { Router } from 'express';
import { requirePermission } from '../../middleware/rbac';
import { validate } from '../../middleware/validate';
import * as controller from './order.controller';
import {
  cancelSchemas,
  deleteItemSchemas,
  idSchemas,
  manualOrderSchemas,
  orderListSchemas,
  updateItemSchemas,
  updateStatusSchemas,
} from './order.validator';

/** /api/admin/orders and /api/admin/dashboard — mounted by admin.router. */
export const adminOrderRouter = Router();
export const dashboardRouter = Router();

const read = requirePermission('orders:read');
const write = requirePermission('orders:write');

dashboardRouter.get('/', requirePermission('dashboard:read'), controller.dashboard);

adminOrderRouter.get('/', read, validate(orderListSchemas), controller.listOrders);
adminOrderRouter.get('/:id', read, validate(idSchemas), controller.getOrder);
adminOrderRouter.patch(
  '/:id/status',
  write,
  validate(updateStatusSchemas),
  controller.updateStatus,
);
adminOrderRouter.post('/:id/cancel', write, validate(cancelSchemas), controller.cancel);
adminOrderRouter.post('/', write, validate(manualOrderSchemas), controller.createManualOrder);
adminOrderRouter.patch(
  '/:id/items/:itemId',
  write,
  validate(updateItemSchemas),
  controller.updateItem,
);
adminOrderRouter.delete(
  '/:id/items/:itemId',
  write,
  validate(deleteItemSchemas),
  controller.deleteItem,
);
