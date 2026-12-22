import { updateSettingsSchema, type ApiSuccess, type StoreSettings } from '@abaya/shared';
import { Router, type RequestHandler } from 'express';
import { actorFrom } from '../../lib/audit';
import { requirePermission } from '../../middleware/rbac';
import { validate, validated } from '../../middleware/validate';
import * as service from './settings.service';

/** /api/admin/settings, mounted by admin.router. */
export const settingsRouter = Router();

const get: RequestHandler = async (_req, res) => {
  const data = await service.getSettings();
  res.json({ data } satisfies ApiSuccess<StoreSettings>);
};

const update: RequestHandler = async (req, res) => {
  const body = validated<typeof updateSettingsSchema>(req, 'body');
  const data = await service.updateSettings(body, actorFrom(req));
  res.json({ data } satisfies ApiSuccess<StoreSettings>);
};

settingsRouter.get('/', requirePermission('settings:read'), get);
settingsRouter.patch(
  '/',
  requirePermission('settings:write'),
  validate({ body: updateSettingsSchema }),
  update,
);
