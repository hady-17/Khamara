import { z } from 'zod';
import { AUTH, MAX_MONEY, MAX_STOCK, PAGINATION } from '../constants/config';
import { CURRENCIES, LOCALES } from '../types/enums';

export const idSchema = z.uuid();
export const idParamsSchema = z.object({ id: idSchema });

export const slugSchema = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Must be lowercase letters, numbers and hyphens');
export const slugParamsSchema = z.object({ slug: slugSchema });

export const localeSchema = z.enum(LOCALES);
export const currencySchema = z.enum(CURRENCIES);

/** Trims and lower-cases before checking the format (z.email().trim() would check first). */
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

/** ISO-8601 timestamp as sent over JSON. */
export const timestampSchema = z.iso.datetime({ offset: true });

/** Money: non-negative integer in the currency's minor unit (see DEFAULT_CURRENCY). */
export const moneySchema = z.int().nonnegative().max(MAX_MONEY);

/** Units in stock. */
export const stockSchema = z.int().nonnegative().max(MAX_STOCK);

/** Position in a list, lowest first. */
export const sortOrderSchema = z.int().min(0).max(100_000);

/** Required non-empty text, trimmed. */
export const textSchema = (max = 255) => z.string().trim().min(1).max(max);

type PatchShape<S extends z.ZodRawShape> = {
  [K in keyof S]: z.ZodOptional<S[K] extends z.ZodDefault<infer Inner> ? Inner : S[K]>;
};

/**
 * Schema for a PATCH body: every field optional, and at least one required.
 * Use this instead of .partial(), which keeps defaults, so leaving a field out
 * would reset it (e.g. renaming a hidden product would make it visible).
 */
export const patchOf = <S extends z.ZodRawShape>(schema: z.ZodObject<S>) => {
  const shape = Object.fromEntries(
    Object.entries(schema.shape).map(([key, field]) => [
      key,
      z.optional(field instanceof z.ZodDefault ? field.unwrap() : field),
    ]),
  ) as unknown as PatchShape<S>;
  return z
    .object(shape)
    .refine((body) => Object.values(body).some((v) => v !== undefined), 'Nothing to update');
};

/** Free text from a query string. Postgres rejects NUL characters, so they're refused here. */
export const queryTextSchema = (max = 100) =>
  textSchema(max).refine((v) => !v.includes('\0'), 'Contains invalid characters');

/** Query-string pagination. Values arrive as strings, so they're coerced. */
export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(PAGINATION.maxPage).default(1),
  pageSize: z.coerce
    .number()
    .int()
    .min(1)
    .max(PAGINATION.maxPageSize)
    .default(PAGINATION.defaultPageSize),
});
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

/**
 * Lebanese mobile number, normalised to E.164 (+961XXXXXXXX).
 * Accepts "03 123 456", "+961 3 123456", "0096170123456", "70-123-456", etc.
 */
export const lebanesePhoneSchema = z
  .string()
  .trim()
  .transform((raw) =>
    raw
      .replace(/[\s\-().]/g, '')
      .replace(/^(\+|00)?961/, '')
      .replace(/^0/, ''),
  )
  .pipe(z.string().regex(/^(3\d{6}|(70|71|76|78|79|81)\d{6})$/, 'Invalid Lebanese mobile number'))
  .transform((local) => `+961${local}`);

export const pinSchema = z
  .string()
  .regex(new RegExp(`^\\d{${AUTH.pinMinLength},${AUTH.pinMaxLength}}$`), 'PIN must be 4-6 digits');
