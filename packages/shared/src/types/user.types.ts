import type { z } from 'zod';
import type {
  loginSchema,
  otpSendSchema,
  otpVerifySchema,
  refreshSchema,
  registerSchema,
} from '../schemas/auth.schema';
import type {
  addressInputSchema,
  addressSchema,
  createAddressSchema,
  profileSchema,
  updateAddressSchema,
  updateProfileSchema,
} from '../schemas/user.schema';

export type Address = z.infer<typeof addressSchema>;
export type AddressInput = z.input<typeof addressInputSchema>;
export type CreateAddressInput = z.input<typeof createAddressSchema>;
export type UpdateAddressInput = z.input<typeof updateAddressSchema>;
export type Profile = z.infer<typeof profileSchema>;
export type UpdateProfileInput = z.input<typeof updateProfileSchema>;

export type RegisterInput = z.input<typeof registerSchema>;
export type LoginInput = z.input<typeof loginSchema>;
export type OtpSendInput = z.input<typeof otpSendSchema>;
export type OtpVerifyInput = z.input<typeof otpVerifySchema>;
export type RefreshInput = z.input<typeof refreshSchema>;
