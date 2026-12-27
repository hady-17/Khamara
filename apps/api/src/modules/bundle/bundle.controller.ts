import type { ApiSuccess, Bundle, slugParamsSchema } from '@abaya/shared';
import type { RequestHandler } from 'express';
import { validated } from '../../middleware/validate';
import * as service from './bundle.service';

export const list: RequestHandler = async (_req, res) => {
  res.json({ data: await service.listBundles() } satisfies ApiSuccess<Bundle[]>);
};

export const getBySlug: RequestHandler = async (req, res) => {
  const { slug } = validated<typeof slugParamsSchema>(req, 'params');
  res.json({ data: await service.getBundleBySlug(slug) } satisfies ApiSuccess<Bundle>);
};
