import type {
  AdminOrder,
  ApiSuccess,
  Dashboard,
  Order,
  Paginated,
  cancelOrderSchema,
  deleteOrderItemSchema,
  idParamsSchema,
  manualOrderSchema,
  orderItemParamsSchema,
  updateOrderItemSchema,
  paginationQuerySchema,
  orderListQuerySchema,
  updateOrderStatusSchema,
} from '@abaya/shared';
import type { RequestHandler } from 'express';
import { actorFrom } from '../../lib/audit';
import { currentUser } from '../../middleware/auth';
import { validated } from '../../middleware/validate';
import * as edit from './order.edit.service';
import * as service from './order.service';

export const listMyOrders: RequestHandler = async (req, res) => {
  const query = validated<typeof paginationQuerySchema>(req, 'query');
  const data = await service.listMyOrders(currentUser(req).id, query);
  res.json({ data } satisfies ApiSuccess<Paginated<Order>>);
};

export const getMyOrder: RequestHandler = async (req, res) => {
  const { id } = validated<typeof idParamsSchema>(req, 'params');
  const data = await service.getMyOrder(currentUser(req).id, id);
  res.json({ data } satisfies ApiSuccess<Order>);
};

export const listOrders: RequestHandler = async (req, res) => {
  const query = validated<typeof orderListQuerySchema>(req, 'query');
  const data = await service.listOrders(query);
  res.json({ data } satisfies ApiSuccess<Paginated<Order>>);
};

export const getOrder: RequestHandler = async (req, res) => {
  const { id } = validated<typeof idParamsSchema>(req, 'params');
  const data = await service.getAdminOrder(id);
  res.json({ data } satisfies ApiSuccess<AdminOrder>);
};

export const updateStatus: RequestHandler = async (req, res) => {
  const { id } = validated<typeof idParamsSchema>(req, 'params');
  const body = validated<typeof updateOrderStatusSchema>(req, 'body');
  const data = await service.updateOrderStatus(id, body, actorFrom(req));
  res.json({ data } satisfies ApiSuccess<AdminOrder>);
};

export const cancel: RequestHandler = async (req, res) => {
  const { id } = validated<typeof idParamsSchema>(req, 'params');
  const body = validated<typeof cancelOrderSchema>(req, 'body');
  const data = await service.cancelOrder(id, body, actorFrom(req));
  res.json({ data } satisfies ApiSuccess<AdminOrder>);
};

export const dashboard: RequestHandler = async (_req, res) => {
  const data = await service.getDashboard();
  res.json({ data } satisfies ApiSuccess<Dashboard>);
};

export const createManualOrder: RequestHandler = async (req, res) => {
  const body = validated<typeof manualOrderSchema>(req, 'body');
  const data = await edit.createManualOrder(body, actorFrom(req));
  res.status(201).json({ data } satisfies ApiSuccess<AdminOrder>);
};

export const updateItem: RequestHandler = async (req, res) => {
  const { id, itemId } = validated<typeof orderItemParamsSchema>(req, 'params');
  const body = validated<typeof updateOrderItemSchema>(req, 'body');
  const data = await edit.updateOrderItemQuantity(id, itemId, body, actorFrom(req));
  res.json({ data } satisfies ApiSuccess<AdminOrder>);
};

export const deleteItem: RequestHandler = async (req, res) => {
  const { id, itemId } = validated<typeof orderItemParamsSchema>(req, 'params');
  const { pin } = validated<typeof deleteOrderItemSchema>(req, 'body');
  const data = await edit.deleteOrderItem(id, itemId, pin, actorFrom(req));
  res.json({ data } satisfies ApiSuccess<AdminOrder>);
};
