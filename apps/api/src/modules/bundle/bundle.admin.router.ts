import { Router } from 'express';
import { requirePermission } from '../../middleware/rbac';
import { validate } from '../../middleware/validate';
import * as controller from './bundle.admin.controller';
import * as schemas from './bundle.admin.validator';

/** /api/admin/bundles. The admin router has already checked who is signed in. */
export const adminBundleRouter = Router();

const read = requirePermission('bundles:read');
const write = requirePermission('bundles:write');

adminBundleRouter.get('/', read, controller.list);
adminBundleRouter.get('/:id', read, validate(schemas.idSchemas), controller.get);
adminBundleRouter.post('/', write, validate(schemas.createSchemas), controller.create);
adminBundleRouter.patch('/:id', write, validate(schemas.updateSchemas), controller.update);
adminBundleRouter.delete('/:id', write, validate(schemas.idSchemas), controller.remove);
