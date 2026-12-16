import { Router } from 'express';
import { requirePermission } from '../../middleware/rbac';
import { validate } from '../../middleware/validate';
import * as controller from './category.admin.controller';
import * as schemas from './category.admin.validator';
import { tree } from './category.controller';

/** /api/admin/categories. The admin router has already checked who is signed in. */
export const adminCategoryRouter = Router();

const write = requirePermission('categories:write');

adminCategoryRouter.get('/', requirePermission('categories:read'), tree);
adminCategoryRouter.post('/', write, validate(schemas.createSchemas), controller.create);
adminCategoryRouter.patch('/:id', write, validate(schemas.updateSchemas), controller.update);
adminCategoryRouter.delete('/:id', write, validate(schemas.deleteSchemas), controller.remove);
