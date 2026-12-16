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

/**
 * Sets req.user if a token was sent, and lets guests through. A bad or expired
 * token is still refused, so the storefront refreshes it instead of quietly
 * showing a signed-in customer an empty guest cart.
 */
export const optionalAuth: RequestHandler = async (req, res, next) => {
  if (req.get('Authorization') === undefined) {
    next();
    return;
  }
  await authenticate(req, res, next);
};

/** The signed-in user, for handlers that run after authenticate. */
export const currentUser = (req: Request): Profile => {
  if (!req.user) throw HttpError.unauthorized();
  return req.user;
};
