import { idSchema } from '@abaya/shared';
import { expect, it } from 'vitest';
import { newId } from '../lib/utils';

it('makes ids the API accepts', () => {
  const ids = Array.from({ length: 200 }, newId);
  expect(ids.every((id) => idSchema.safeParse(id).success)).toBe(true);
  expect(new Set(ids).size).toBe(200);
});
