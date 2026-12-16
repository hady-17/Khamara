import type { Category } from '@abaya/shared';
import { describe, expect, it } from 'vitest';
import { buildCategoryTree, collectCategoryIds } from './category.tree';

const category = (slug: string, parentId: string | null = null): Category => ({
  id: slug,
  slug,
  nameEn: slug,
  nameAr: slug,
  parentId,
  sortOrder: 0,
});

// Children listed before their parent on purpose.
const categories = [
  category('silk', 'occasion'),
  category('abayas'),
  category('occasion', 'abayas'),
  category('everyday', 'abayas'),
  category('hijabs'),
];

describe('buildCategoryTree', () => {
  it('nests children and keeps sibling order', () => {
    const tree = buildCategoryTree(categories);
    expect(tree.map((c) => c.slug)).toEqual(['abayas', 'hijabs']);
    expect(tree[0]!.children.map((c) => c.slug)).toEqual(['occasion', 'everyday']);
    expect(tree[0]!.children[0]!.children.map((c) => c.slug)).toEqual(['silk']);
  });
});

describe('collectCategoryIds', () => {
  it('includes every level below the category', () => {
    expect(collectCategoryIds(categories, 'abayas')!.sort()).toEqual([
      'abayas',
      'everyday',
      'occasion',
      'silk',
    ]);
    expect(collectCategoryIds(categories, 'hijabs')).toEqual(['hijabs']);
  });

  it('returns null for an unknown slug', () => {
    expect(collectCategoryIds(categories, 'nope')).toBeNull();
  });

  it('stops on a cycle', () => {
    expect(collectCategoryIds([category('a', 'b'), category('b', 'a')], 'a')).toEqual(['a', 'b']);
  });
});
