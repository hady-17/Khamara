import type {
  ApiSuccess,
  InventoryItem,
  Paginated,
  inventoryListQuerySchema,
  updateInventoryRequestSchema,
  variantIdParamsSchema,
} from '@abaya/shared';
import type { RequestHandler } from 'express';
import { actorFrom } from '../../lib/audit';
import { validated } from '../../middleware/validate';
import * as service from './inventory.service';

export const list: RequestHandler = async (req, res) => {
  const query = validated<typeof inventoryListQuerySchema>(req, 'query');
  res.json((await service.listInventory(query)) satisfies Paginated<InventoryItem>);
};

export const update: RequestHandler = async (req, res) => {
  const { variantId } = validated<typeof variantIdParamsSchema>(req, 'params');
  const { pin, ...changes } = validated<typeof updateInventoryRequestSchema>(req, 'body');
  const data = await service.updateStock(variantId, changes, pin, actorFrom(req));
  res.json({ data } satisfies ApiSuccess<InventoryItem>);
};
