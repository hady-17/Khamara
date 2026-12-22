import {
  cancelOrderSchema,
  idParamsSchema,
  orderListQuerySchema,
  paginationQuerySchema,
  updateOrderStatusSchema,
} from '@abaya/shared';

export const idSchemas = { params: idParamsSchema };
export const orderListSchemas = { query: orderListQuerySchema };
export const myOrderListSchemas = { query: paginationQuerySchema };
export const updateStatusSchemas = { params: idParamsSchema, body: updateOrderStatusSchema };
export const cancelSchemas = { params: idParamsSchema, body: cancelOrderSchema };
