import { PRODUCT_IMAGES } from '@abaya/shared';
import { raw, Router } from 'express';
import { requirePermission } from '../../middleware/rbac';
import { validate } from '../../middleware/validate';
import * as controller from './product.admin.controller';
import * as schemas from './product.admin.validator';

/** /api/admin/products. The admin router has already checked who is signed in. */
export const adminProductRouter = Router();

const read = requirePermission('products:read');
const write = requirePermission('products:write');

adminProductRouter.get('/', read, validate(schemas.listSchemas), controller.list);
adminProductRouter.post('/', write, validate(schemas.createSchemas), controller.create);
adminProductRouter.get('/:id', read, validate(schemas.byIdSchemas), controller.get);
adminProductRouter.patch('/:id', write, validate(schemas.updateSchemas), controller.update);
adminProductRouter.delete('/:id', write, validate(schemas.deleteSchemas), controller.remove);

adminProductRouter.post(
  '/:id/variants',
  write,
  validate(schemas.addVariantSchemas),
  controller.addVariant,
);
adminProductRouter.patch(
  '/:id/variants/:variantId',
  write,
  validate(schemas.updateVariantSchemas),
  controller.updateVariant,
);
adminProductRouter.delete(
  '/:id/variants/:variantId',
  write,
  validate(schemas.deleteVariantSchemas),
  controller.removeVariant,
);

adminProductRouter.post(
  '/:id/images',
  write,
  validate(schemas.addImageSchemas),
  controller.addImage,
);
adminProductRouter.post(
  '/:id/images/upload',
  write,
  validate(schemas.uploadImageSchemas),
  raw({ type: [...PRODUCT_IMAGES.uploadTypes], limit: PRODUCT_IMAGES.maxUploadBytes }),
  controller.uploadImage,
);
adminProductRouter.patch(
  '/:id/images/:imageId',
  write,
  validate(schemas.updateImageSchemas),
  controller.updateImage,
);
adminProductRouter.delete(
  '/:id/images/:imageId',
  write,
  validate(schemas.deleteImageSchemas),
  controller.removeImage,
);
