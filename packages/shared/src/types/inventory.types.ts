import type { z } from 'zod';
import type {
  inventoryItemSchema,
  inventoryListQuerySchema,
  updateInventorySchema,
} from '../schemas/inventory.schema';

export type InventoryItem = z.infer<typeof inventoryItemSchema>;
export type InventoryListQuery = z.infer<typeof inventoryListQuerySchema>;
export type UpdateInventoryInput = z.input<typeof updateInventorySchema>;
