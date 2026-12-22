import { Router } from 'express';
import { validate } from '../../middleware/validate';
import * as controller from './order.controller';
import { idSchemas, myOrderListSchemas } from './order.validator';

/** /api/account/orders — customer's own orders. Auth is applied by the account router. */
export const orderRouter = Router();

orderRouter.get('/', validate(myOrderListSchemas), controller.listMyOrders);
orderRouter.get('/:id', validate(idSchemas), controller.getMyOrder);
