import { Router } from 'express';
import { checkoutLimiter } from '../../config/rate-limit';
import { authenticate } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import * as controller from './checkout.controller';
import { checkoutSchemas, guestCheckoutSchemas } from './checkout.validator';

export const checkoutRouter = Router();

checkoutRouter.post(
  '/',
  checkoutLimiter,
  authenticate,
  validate(checkoutSchemas),
  controller.checkout,
);
checkoutRouter.post(
  '/guest',
  checkoutLimiter,
  validate(guestCheckoutSchemas),
  controller.guestCheckout,
);
