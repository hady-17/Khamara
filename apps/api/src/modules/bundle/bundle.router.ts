import { slugParamsSchema } from '@abaya/shared';
import { Router } from 'express';
import { validate } from '../../middleware/validate';
import * as controller from './bundle.controller';

/** Public, read-only. Bundle management lives under /api/admin. */
export const bundleRouter = Router();

bundleRouter.get('/', controller.list);
bundleRouter.get('/:slug', validate({ params: slugParamsSchema }), controller.getBySlug);
