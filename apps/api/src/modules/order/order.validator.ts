import {
  cancelOrderSchema,
  deleteOrderItemSchema,
  idParamsSchema,
  manualOrderSchema,
  orderItemParamsSchema,
  orderListQuerySchema,
  paginationQuerySchema,
  updateOrderItemSchema,
  updateOrderStatusSchema,
} from '@abaya/shared';

export const idSchemas = { params: idParamsSchema };
export const orderListSchemas = { query: orderListQuerySchema };
export const myOrderListSchemas = { query: paginationQuerySchema };
export const updateStatusSchemas = { params: idParamsSchema, body: updateOrderStatusSchema };
export const cancelSchemas = { params: idParamsSchema, body: cancelOrderSchema };
export const manualOrderSchemas = { body: manualOrderSchema };
export const updateItemSchemas = { params: orderItemParamsSchema, body: updateOrderItemSchema };
export const deleteItemSchemas = { params: orderItemParamsSchema, body: deleteOrderItemSchema };
