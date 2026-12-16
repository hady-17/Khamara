import type {
  ApiSuccess,
  Category,
  createCategorySchema,
  idParamsSchema,
  updateCategorySchema,
} from '@abaya/shared';
import type { RequestHandler } from 'express';
import { actorFrom } from '../../lib/audit';
import { validated } from '../../middleware/validate';
import * as service from './category.admin.service';

export const create: RequestHandler = async (req, res) => {
  const body = validated<typeof createCategorySchema>(req, 'body');
  const data = await service.createCategory(body, actorFrom(req));
  res.status(201).json({ data } satisfies ApiSuccess<Category>);
};

export const update: RequestHandler = async (req, res) => {
  const { id } = validated<typeof idParamsSchema>(req, 'params');
  const body = validated<typeof updateCategorySchema>(req, 'body');
  const data = await service.updateCategory(id, body, actorFrom(req));
  res.json({ data } satisfies ApiSuccess<Category>);
};

export const remove: RequestHandler = async (req, res) => {
  const { id } = validated<typeof idParamsSchema>(req, 'params');
  await service.deleteCategory(id, actorFrom(req));
  res.status(204).end();
};
