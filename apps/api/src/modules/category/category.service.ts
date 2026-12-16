import { type Prisma, prisma } from '@abaya/db';
import type { Category, CategoryNode } from '@abaya/shared';
import { buildCategoryTree, collectCategoryIds } from './category.tree';

export const categorySelect = {
  id: true,
  slug: true,
  nameEn: true,
  nameAr: true,
  parentId: true,
  sortOrder: true,
} satisfies Prisma.CategorySelect;

export async function getCategoryTree(): Promise<CategoryNode[]> {
  return buildCategoryTree(await findAll());
}

export async function categoryExists(slug: string): Promise<boolean> {
  return (await prisma.category.count({ where: { slug } })) > 0;
}

/** Ids of a category and everything nested under it, or null if the slug is unknown. */
export async function getCategoryIdsWithin(slug: string): Promise<string[] | null> {
  return collectCategoryIds(await findAll(), slug);
}

/** A store has a few dozen categories at most, so the tree is built in memory. */
const findAll = (): Promise<Category[]> =>
  prisma.category.findMany({
    orderBy: [{ sortOrder: 'asc' }, { nameEn: 'asc' }],
    select: categorySelect,
  });
