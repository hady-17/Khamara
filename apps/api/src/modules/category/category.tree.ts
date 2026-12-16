import type { Category, CategoryNode } from '@abaya/shared';

/** Nests a flat list under its parents. Siblings keep the order they came in. */
export function buildCategoryTree(categories: Category[]): CategoryNode[] {
  const nodes = new Map<string, CategoryNode>(
    categories.map((c) => [c.id, { ...c, children: [] }]),
  );
  const roots: CategoryNode[] = [];
  for (const node of nodes.values()) {
    if (node.parentId === null) roots.push(node);
    else nodes.get(node.parentId)?.children.push(node);
  }
  return roots;
}

/** Ids of the category with this slug and all its descendants, or null if there's no such slug. */
export function collectCategoryIds(categories: Category[], slug: string): string[] | null {
  const root = categories.find((c) => c.slug === slug);
  if (!root) return null;
  const ids = new Set([root.id]); // a Set also visits ids added while iterating, and stops on cycles
  for (const id of ids) {
    for (const c of categories) if (c.parentId === id) ids.add(c.id);
  }
  return [...ids];
}
