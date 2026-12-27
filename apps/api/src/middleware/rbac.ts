import { hasPermission, type Permission } from '@abaya/shared';
import type { RequestHandler } from 'express';
import { HttpError } from '../lib/http-error';
import { currentUser } from './auth';

/** Requires a permission, e.g. requirePermission('products:write'). Use after authenticate. */
export const requirePermission = (permission: Permission): RequestHandler => {
  const check: RequestHandler = (req, _res, next) => {
    if (!hasPermission(currentUser(req).permissions, permission)) throw HttpError.forbidden();
    next();
  };
  // Tagged, so a test can check that every admin route has one.
  return Object.assign(check, { permission });
};
