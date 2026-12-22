import { z } from 'zod';
import { LEBANON_REGIONS } from '../types/enums';
import {
  idSchema,
  lebanesePhoneSchema,
  localeSchema,
  patchOf,
  pinSchema,
  textSchema,
} from './common.schema';

export const addressSchema = z.object({
  id: idSchema,
  label: z.string(),
  line1: z.string(),
  line2: z.string().nullable(),
  city: z.string(),
  region: z.enum(LEBANON_REGIONS),
  isDefault: z.boolean(),
});

/** Address fields typed in by a customer (account or guest checkout). */
export const addressInputSchema = z.object({
  label: textSchema(50).default('Home'),
  line1: textSchema(200),
  line2: z.string().trim().max(200).nullable().default(null),
  city: textSchema(100),
  /** Governorate; must be covered by an active shipping zone at checkout. */
  region: z.enum(LEBANON_REGIONS),
});

export const createAddressSchema = addressInputSchema.extend({
  isDefault: z.boolean().default(false),
});
export const updateAddressSchema = patchOf(createAddressSchema);

export const profileSchema = z.object({
  id: idSchema,
  email: z.email().nullable(),
  phone: z.string().nullable(),
  fullName: z.string(),
  preferredLocale: localeSchema,
  /** What an admin may do, e.g. "products:write". Empty for customers. */
  permissions: z.array(z.string()),
});

export const updateProfileSchema = z.object({
  fullName: textSchema(120).optional(),
  phone: lebanesePhoneSchema.optional(),
  preferredLocale: localeSchema.optional(),
});

/** PUT /api/admin/pin: sets the signed-in admin's PIN. Changing an existing PIN needs the current one. */
export const setPinSchema = z.object({
  pin: pinSchema,
  currentPin: pinSchema.optional(),
});
