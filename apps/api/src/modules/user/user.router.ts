import {
  createAddressSchema,
  idParamsSchema,
  updateAddressSchema,
  updateProfileSchema,
} from '@abaya/shared';
import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { orderRouter } from '../order/order.router';
import * as controller from './user.controller';

/** /api/account: everything here needs a signed-in user. */
export const userRouter = Router();

userRouter.use(authenticate);
userRouter.get('/profile', controller.getProfile);
userRouter.patch('/profile', validate({ body: updateProfileSchema }), controller.patchProfile);
userRouter.get('/addresses', controller.listAddresses);
userRouter.post('/addresses', validate({ body: createAddressSchema }), controller.createAddress);
userRouter.patch(
  '/addresses/:id',
  validate({ params: idParamsSchema, body: updateAddressSchema }),
  controller.updateAddress,
);
userRouter.delete('/addresses/:id', validate({ params: idParamsSchema }), controller.deleteAddress);
userRouter.get('/loyalty', controller.getLoyalty);
userRouter.use('/orders', orderRouter);
