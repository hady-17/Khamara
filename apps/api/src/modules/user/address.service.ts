import { type Prisma, prisma } from '@abaya/db';
import type { Address, createAddressSchema, updateAddressSchema } from '@abaya/shared';
import { addressSchema } from '@abaya/shared';
import type { z } from 'zod';
import { HttpError } from '../../lib/http-error';

const order = [{ isDefault: 'desc' }, { createdAt: 'asc' }] as const;
const MAX_ADDRESSES = 20;

/** Changes to one customer's addresses wait for each other, so there is always exactly one default. */
const lockCustomer = (tx: Prisma.TransactionClient, userId: string) =>
  tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;

export async function listAddresses(userId: string): Promise<Address[]> {
  const rows = await prisma.address.findMany({ where: { userId }, orderBy: [...order] });
  return rows.map((r) => addressSchema.parse(r));
}

export async function createAddress(
  userId: string,
  input: z.infer<typeof createAddressSchema>,
): Promise<Address> {
  const row = await prisma.$transaction(async (tx) => {
    await lockCustomer(tx, userId);
    const count = await tx.address.count({ where: { userId } });
    if (count >= MAX_ADDRESSES) {
      throw new HttpError(
        409,
        'TOO_MANY_ADDRESSES',
        `You can save up to ${MAX_ADDRESSES} addresses`,
      );
    }
    // The first address is always the default.
    const isDefault = input.isDefault || count === 0;
    if (isDefault) await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
    return tx.address.create({ data: { ...input, isDefault, userId } });
  });
  return addressSchema.parse(row);
}

export async function updateAddress(
  userId: string,
  id: string,
  input: z.infer<typeof updateAddressSchema>,
): Promise<Address> {
  const row = await prisma.$transaction(async (tx) => {
    await lockCustomer(tx, userId);
    const own = await tx.address.findFirst({ where: { id, userId } });
    if (!own) throw HttpError.notFound();
    if (input.isDefault) {
      await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
    }
    // The default can't be unset directly: make another one the default instead.
    const { isDefault, ...rest } = input;
    return tx.address.update({
      where: { id },
      data: { ...rest, ...(isDefault ? { isDefault: true } : {}) },
    });
  });
  return addressSchema.parse(row);
}

export async function deleteAddress(userId: string, id: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await lockCustomer(tx, userId);
    const own = await tx.address.findFirst({ where: { id, userId } });
    if (!own) throw HttpError.notFound();
    await tx.address.delete({ where: { id } });
    if (own.isDefault) {
      const next = await tx.address.findFirst({ where: { userId }, orderBy: { createdAt: 'asc' } });
      if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
    }
  });
}
