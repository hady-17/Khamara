import { Router } from 'express';
import { requirePermission } from '../../middleware/rbac';
import { validate } from '../../middleware/validate';
import * as controller from './inventory.controller';
import { listSchemas, updateSchemas } from './inventory.validator';

/** /api/admin/inventory. The admin router has already checked who is signed in. */
export const inventoryRouter = Router();

inventoryRouter.get(
  '/',
  requirePermission('inventory:read'),
  validate(listSchemas),
  controller.list,
);
inventoryRouter.patch(
  '/:variantId',
  requirePermission('inventory:write'),
  validate(updateSchemas),
  controller.update,
);
