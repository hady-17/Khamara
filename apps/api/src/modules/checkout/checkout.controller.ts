import type { ApiSuccess, Order, checkoutSchema, guestCheckoutSchema } from '@abaya/shared';
import type { RequestHandler } from 'express';
import { currentUser } from '../../middleware/auth';
import { validated } from '../../middleware/validate';
import * as service from './checkout.service';

export const checkout: RequestHandler = async (req, res) => {
  const body = validated<typeof checkoutSchema>(req, 'body');
  const data = await service.checkoutCustomer(currentUser(req), body);
  res.status(201).json({ data } satisfies ApiSuccess<Order>);
};

export const guestCheckout: RequestHandler = async (req, res) => {
  const body = validated<typeof guestCheckoutSchema>(req, 'body');
  const data = await service.checkoutGuest(body);
  res.status(201).json({ data } satisfies ApiSuccess<Order>);
};
