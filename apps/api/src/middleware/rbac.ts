import { hasPermission, type Permission } from '@abaya/shared';
import type { RequestHandler } from 'express';
import { HttpError } from '../lib/http-error';
import { currentUser } from './auth';

/** Requires a permission, e.g. requirePermission('products:write'). Use after authenticate. */
export const requirePermission =
  (permission: Permission): RequestHandler =>
  (req, _res, next) => {
    if (!hasPermission(currentUser(req).permissions, permission)) throw HttpError.forbidden();
    next();
  };
