import type {
  AdminBundle,
  ApiSuccess,
  createBundleSchema,
  idParamsSchema,
  updateBundleSchema,
} from '@abaya/shared';
import type { RequestHandler } from 'express';
import { actorFrom } from '../../lib/audit';
import { validated } from '../../middleware/validate';
import * as service from './bundle.admin.service';

export const list: RequestHandler = async (_req, res) => {
  res.json({ data: await service.listBundles() } satisfies ApiSuccess<AdminBundle[]>);
};

export const get: RequestHandler = async (req, res) => {
  const { id } = validated<typeof idParamsSchema>(req, 'params');
  res.json({ data: await service.getBundle(id) } satisfies ApiSuccess<AdminBundle>);
};

export const create: RequestHandler = async (req, res) => {
  const body = validated<typeof createBundleSchema>(req, 'body');
  const data = await service.createBundle(body, actorFrom(req));
  res.status(201).json({ data } satisfies ApiSuccess<AdminBundle>);
};

export const update: RequestHandler = async (req, res) => {
  const { id } = validated<typeof idParamsSchema>(req, 'params');
  const body = validated<typeof updateBundleSchema>(req, 'body');
  const data = await service.updateBundle(id, body, actorFrom(req));
  res.json({ data } satisfies ApiSuccess<AdminBundle>);
};

export const remove: RequestHandler = async (req, res) => {
  const { id } = validated<typeof idParamsSchema>(req, 'params');
  await service.deleteBundle(id, actorFrom(req));
  res.status(204).end();
};
