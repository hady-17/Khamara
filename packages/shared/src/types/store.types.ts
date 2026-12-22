import type { z } from 'zod';
import type { auditEntrySchema, auditLogQuerySchema } from '../schemas/audit.schema';
import type { storeSettingsSchema, updateSettingsSchema } from '../schemas/settings.schema';
import type { adminShippingZoneSchema } from '../schemas/shipping.schema';

export type AdminShippingZone = z.infer<typeof adminShippingZoneSchema>;
export type StoreSettings = z.infer<typeof storeSettingsSchema>;
export type UpdateSettingsInput = z.input<typeof updateSettingsSchema>;
export type AuditEntry = z.infer<typeof auditEntrySchema>;
export type AuditLogQuery = z.input<typeof auditLogQuerySchema>;
