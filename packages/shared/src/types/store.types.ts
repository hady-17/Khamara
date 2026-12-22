import type { z } from 'zod';
import type { auditEntrySchema, auditLogQuerySchema } from '../schemas/audit.schema';
import type {
  createRoleSchema,
  grantRoleSchema,
  roleSchema,
  staffMemberSchema,
  updateRoleSchema,
  updateStaffSchema,
} from '../schemas/staff.schema';
import type { storeSettingsSchema, updateSettingsSchema } from '../schemas/settings.schema';
import type { adminShippingZoneSchema } from '../schemas/shipping.schema';

export type AdminShippingZone = z.infer<typeof adminShippingZoneSchema>;
export type StoreSettings = z.infer<typeof storeSettingsSchema>;
export type UpdateSettingsInput = z.input<typeof updateSettingsSchema>;
export type AuditEntry = z.infer<typeof auditEntrySchema>;
export type AuditLogQuery = z.input<typeof auditLogQuerySchema>;

export type Role = z.infer<typeof roleSchema>;
export type CreateRoleInput = z.input<typeof createRoleSchema>;
export type UpdateRoleInput = z.input<typeof updateRoleSchema>;
export type StaffMember = z.infer<typeof staffMemberSchema>;
export type GrantRoleInput = z.input<typeof grantRoleSchema>;
export type UpdateStaffInput = z.input<typeof updateStaffSchema>;
