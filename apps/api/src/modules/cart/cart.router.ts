import { Router } from 'express';
import { authenticate, optionalAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import * as controller from './cart.controller';
import {
  addItemSchemas,
  mergeSchemas,
  removeItemSchemas,
  updateItemSchemas,
} from './cart.validator';

/** /api/cart: customers by their token, guests by the X-Cart-Session header. */
export const cartRouter = Router();

cartRouter.get('/', optionalAuth, controller.get);
cartRouter.post('/items', optionalAuth, validate(addItemSchemas), controller.addItem);
cartRouter.patch('/items/:id', optionalAuth, validate(updateItemSchemas), controller.updateItem);
cartRouter.delete('/items/:id', optionalAuth, validate(removeItemSchemas), controller.removeItem);
cartRouter.post('/merge', authenticate, validate(mergeSchemas), controller.merge);
