import type { z } from 'zod';
import type { customerDetailSchema, customerSummarySchema } from '../schemas/customer.schema';
import type {
  authSessionSchema,
  loginSchema,
  otpSendSchema,
  otpVerifySchema,
  refreshSchema,
  registerResultSchema,
  registerSchema,
} from '../schemas/auth.schema';
import type {
  addressInputSchema,
  addressSchema,
  createAddressSchema,
  profileSchema,
  setPinSchema,
  updateAddressSchema,
  updateProfileSchema,
} from '../schemas/user.schema';

export type Address = z.infer<typeof addressSchema>;
export type AddressInput = z.input<typeof addressInputSchema>;
export type CreateAddressInput = z.input<typeof createAddressSchema>;
export type UpdateAddressInput = z.input<typeof updateAddressSchema>;
export type Profile = z.infer<typeof profileSchema>;
export type UpdateProfileInput = z.input<typeof updateProfileSchema>;

export type AuthSession = z.infer<typeof authSessionSchema>;
export type RegisterResult = z.infer<typeof registerResultSchema>;
export type RegisterInput = z.input<typeof registerSchema>;
export type LoginInput = z.input<typeof loginSchema>;
export type OtpSendInput = z.input<typeof otpSendSchema>;
export type OtpVerifyInput = z.input<typeof otpVerifySchema>;
export type RefreshInput = z.input<typeof refreshSchema>;

export type CustomerSummary = z.infer<typeof customerSummarySchema>;
export type CustomerDetail = z.infer<typeof customerDetailSchema>;
export type SetPinInput = z.input<typeof setPinSchema>;
