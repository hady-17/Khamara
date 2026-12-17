import { Router } from 'express';
import * as controller from './shipping.controller';

/** Public, read-only. */
export const shippingRouter = Router();

shippingRouter.get('/', controller.list);
