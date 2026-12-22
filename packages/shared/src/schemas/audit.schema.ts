import { z } from 'zod';
import { idSchema, paginationQuerySchema, timestampSchema } from './common.schema';

export const auditEntrySchema = z.object({
  id: idSchema,
  /** e.g. "order.cancel" */
  action: z.string(),
  entity: z.string(),
  entityId: z.string().nullable(),
  before: z.record(z.string(), z.unknown()).nullable(),
  after: z.record(z.string(), z.unknown()).nullable(),
  /** Null once the admin's account is gone. */
  admin: z.object({ id: idSchema, fullName: z.string() }).nullable(),
  ip: z.string().nullable(),
  requestId: z.string().nullable(),
  createdAt: timestampSchema,
});

/** GET /api/admin/audit-log, newest first. */
export const auditLogQuerySchema = paginationQuerySchema.extend({
  entity: z.string().trim().min(1).max(60).optional(),
  entityId: z.string().trim().min(1).max(100).optional(),
  adminId: idSchema.optional(),
  /** Matches the start: "order." finds every order action. */
  action: z.string().trim().min(1).max(100).optional(),
  from: timestampSchema.optional(),
  to: timestampSchema.optional(),
});
