import { Prisma } from '@abaya/db';
import { HttpError } from './http-error';

/** Unique constraints an admin can run into, and the form fields to point at. */
const UNIQUE_FIELDS: Record<string, string[]> = {
  products_slug_key: ['slug'],
  categories_slug_key: ['slug'],
  bundles_slug_key: ['slug'],
  variants_sku_key: ['sku'],
  variants_product_id_size_color_key: ['size', 'color'],
};

/**
 * Database errors that are really the caller's: a duplicate value, a row that's
 * gone, or one that's still referenced. Everything else is returned unchanged.
 */
export function fromPrismaError(err: unknown): unknown {
  if (!(err instanceof Prisma.PrismaClientKnownRequestError)) return err;
  switch (err.code) {
    case 'P2002': {
      const fields = UNIQUE_FIELDS[violatedConstraint(err.meta) ?? ''] ?? [];
      const message = fields.length ? `Already in use: ${fields.join(' + ')}` : 'Already in use';
      return HttpError.conflict(message, { fields });
    }
    case 'P2003':
      return HttpError.conflict('Still used by, or refers to, another record');
    case 'P2025':
      return HttpError.notFound();
    default:
      return err;
  }
}

interface DriverMeta {
  driverAdapterError?: { cause?: { constraint?: { index?: string } } };
}

/** Constraint name, as reported by the pg driver adapter. */
const violatedConstraint = (meta: unknown) =>
  (meta as DriverMeta | undefined)?.driverAdapterError?.cause?.constraint?.index;
