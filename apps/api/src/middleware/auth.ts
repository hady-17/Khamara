import type { Profile } from '@abaya/shared';
import { setUserId } from '@abaya/logger';
import type { Request, RequestHandler } from 'express';
import { verifyAccessToken } from '../lib/access-token';
import { HttpError } from '../lib/http-error';
import { loadUser } from '../modules/user/user.service';

export const bearerToken = (req: Request): string => {
  const token = /^Bearer +(\S+)$/i.exec(req.get('Authorization') ?? '')?.[1];
  if (!token) throw HttpError.unauthorized();
  return token;
};

/**
 * Requires a signed-in user and sets req.user. The account is read on every
 * request, so deactivating someone or changing their role applies immediately.
 */
export const authenticate: RequestHandler = async (req, _res, next) => {
  const user = await loadUser(await verifyAccessToken(bearerToken(req)));
  setUserId(user.id);
  req.user = user;
  next();
};

/** The signed-in user, for handlers that run after authenticate. */
export const currentUser = (req: Request): Profile => {
  if (!req.user) throw HttpError.unauthorized();
  return req.user;
};
