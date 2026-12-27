import type { z } from 'zod';
import type {
  adminBundleSchema,
  bundleSchema,
  createBundleSchema,
  updateBundleSchema,
} from '../schemas/bundle.schema';

export type Bundle = z.infer<typeof bundleSchema>;
export type AdminBundle = z.infer<typeof adminBundleSchema>;
export type CreateBundleInput = z.input<typeof createBundleSchema>;
export type UpdateBundleInput = z.input<typeof updateBundleSchema>;
