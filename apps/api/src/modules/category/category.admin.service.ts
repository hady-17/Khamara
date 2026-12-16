import { type Prisma, prisma } from '@abaya/db';
import type { Category, createCategorySchema, updateCategorySchema } from '@abaya/shared';
import type { z } from 'zod';
import { pickChanged, recordAudit, type Actor } from '../../lib/audit';
import { HttpError } from '../../lib/http-error';
import { categorySelect } from './category.service';
import { collectCategoryIds } from './category.tree';

type Tx = Prisma.TransactionClient;

export function createCategory(
  input: z.infer<typeof createCategorySchema>,
  actor: Actor,
): Promise<Category> {
  return prisma.$transaction(async (tx) => {
    if (input.parentId && !(await tx.category.count({ where: { id: input.parentId } }))) {
      throw HttpError.badRequest('Parent category not found');
    }
    const category = await tx.category.create({ data: input, select: categorySelect });
    await recordAudit(tx, actor, {
      action: 'category.create',
      entity: 'category',
      entityId: category.id,
      after: input,
    });
    return category;
  });
}

export function updateCategory(
  id: string,
  changes: z.infer<typeof updateCategorySchema>,
  actor: Actor,
): Promise<Category> {
  return prisma.$transaction(async (tx) => {
    const before = await requireCategory(tx, id);
    if (changes.parentId) await checkNewParent(tx, before, changes.parentId);
    const category = await tx.category.update({
      where: { id },
      data: changes,
      select: categorySelect,
    });
    await recordAudit(tx, actor, {
      action: 'category.update',
      entity: 'category',
      entityId: id,
      before: pickChanged(before, changes),
      after: changes,
    });
    return category;
  });
}

/** Only empty categories can be deleted, so products never lose theirs. */
export function deleteCategory(id: string, actor: Actor): Promise<void> {
  return prisma.$transaction(async (tx) => {
    const before = await requireCategory(tx, id);
    if (await tx.category.count({ where: { parentId: id } })) {
      throw HttpError.conflict('Move or delete its subcategories first');
    }
    if (await tx.product.count({ where: { categoryId: id } })) {
      throw HttpError.conflict('Move or delete its products first');
    }
    await tx.category.delete({ where: { id } });
    await recordAudit(tx, actor, {
      action: 'category.delete',
      entity: 'category',
      entityId: id,
      before,
    });
  });
}

async function requireCategory(tx: Tx, id: string): Promise<Category> {
  const category = await tx.category.findUnique({ where: { id }, select: categorySelect });
  if (!category) throw HttpError.notFound('Category not found');
  return category;
}

/** A category placed inside itself would drop out of the tree, with everything under it. */
async function checkNewParent(tx: Tx, category: Category, parentId: string): Promise<void> {
  const all = await tx.category.findMany({ select: categorySelect });
  if (!all.some((c) => c.id === parentId)) throw HttpError.badRequest('Parent category not found');
  if (collectCategoryIds(all, category.slug)?.includes(parentId)) {
    throw HttpError.badRequest("A category can't be moved inside itself");
  }
}
