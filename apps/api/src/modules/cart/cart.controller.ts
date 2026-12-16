import {
  CART_SESSION_HEADER,
  cartSessionSchema,
  type ApiSuccess,
  type Cart,
  type addCartItemSchema,
  type idParamsSchema,
  type mergeCartSchema,
  type updateCartItemSchema,
} from '@abaya/shared';
import type { Request, RequestHandler, Response } from 'express';
import { currentUser } from '../../middleware/auth';
import { validated } from '../../middleware/validate';
import * as service from './cart.service';

const send = (res: Response, data: Cart, status = 200) => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).json({ data } satisfies ApiSuccess<Cart>);
};

/** Whose cart this request is about. A malformed session id counts as having none. */
function ownerOf(req: Request): service.CartOwner {
  if (req.user) return { userId: req.user.id };
  const session = cartSessionSchema.safeParse(req.get(CART_SESSION_HEADER));
  return { sessionId: session.success ? session.data : null };
}

export const get: RequestHandler = async (req, res) => {
  send(res, await service.getCart(ownerOf(req)));
};

export const addItem: RequestHandler = async (req, res) => {
  const { variantId, quantity } = validated<typeof addCartItemSchema>(req, 'body');
  send(res, await service.addItem(ownerOf(req), variantId, quantity), 201);
};

export const updateItem: RequestHandler = async (req, res) => {
  const { id } = validated<typeof idParamsSchema>(req, 'params');
  const { quantity } = validated<typeof updateCartItemSchema>(req, 'body');
  send(res, await service.updateItem(ownerOf(req), id, quantity));
};

export const removeItem: RequestHandler = async (req, res) => {
  const { id } = validated<typeof idParamsSchema>(req, 'params');
  send(res, await service.removeItem(ownerOf(req), id));
};

export const merge: RequestHandler = async (req, res) => {
  const { sessionId } = validated<typeof mergeCartSchema>(req, 'body');
  send(res, await service.mergeGuestCart(currentUser(req).id, sessionId));
};
