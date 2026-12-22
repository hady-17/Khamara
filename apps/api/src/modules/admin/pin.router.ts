import { setPinSchema } from '@abaya/shared';
import { Router, type RequestHandler } from 'express';
import { actorFrom } from '../../lib/audit';
import { HttpError } from '../../lib/http-error';
import { currentUser } from '../../middleware/auth';
import { validate, validated } from '../../middleware/validate';
import { setPin } from './pin.service';

/** /api/admin/pin, mounted by admin.router. Only for accounts that have a role. */
export const pinRouter = Router();

const put: RequestHandler = async (req, res) => {
  const user = currentUser(req);
  if (!user.permissions.length) throw HttpError.forbidden();
  await setPin(user.id, validated<typeof setPinSchema>(req, 'body'), actorFrom(req));
  res.status(204).end();
};

pinRouter.put('/', validate({ body: setPinSchema }), put);
