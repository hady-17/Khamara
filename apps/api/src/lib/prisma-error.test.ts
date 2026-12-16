import { Prisma } from '@abaya/db';
import { describe, expect, it } from 'vitest';
import { fromPrismaError } from './prisma-error';

const prismaError = (code: string, index?: string) =>
  new Prisma.PrismaClientKnownRequestError('x', {
    code,
    clientVersion: 'test',
    meta: { driverAdapterError: { cause: { constraint: { index } } } },
  });

describe('fromPrismaError', () => {
  it('names the fields of a duplicate value', () => {
    expect(
      fromPrismaError(prismaError('P2002', 'variants_product_id_size_color_key')),
    ).toMatchObject({
      status: 409,
      message: 'Already in use: size + color',
      details: { fields: ['size', 'color'] },
    });
    expect(fromPrismaError(prismaError('P2002', 'other_key'))).toMatchObject({
      status: 409,
      details: { fields: [] },
    });
  });

  it('maps missing and still-referenced rows', () => {
    expect(fromPrismaError(prismaError('P2025'))).toMatchObject({ status: 404 });
    expect(fromPrismaError(prismaError('P2003'))).toMatchObject({ status: 409 });
  });

  it('leaves other errors alone', () => {
    const errors = [new Error('x'), prismaError('P1001')];
    for (const err of errors) expect(fromPrismaError(err)).toBe(err);
  });
});
