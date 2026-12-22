import {
  auditLogQuerySchema,
  type ApiSuccess,
  type AuditEntry,
  type Paginated,
} from '@abaya/shared';
import { Router, type RequestHandler } from 'express';
import { requirePermission } from '../../middleware/rbac';
import { validate, validated } from '../../middleware/validate';
import * as service from './audit.service';

/** /api/admin/audit-log, mounted by admin.router. Read-only: entries are only written by the changes themselves. */
export const auditRouter = Router();

const list: RequestHandler = async (req, res) => {
  const data = await service.listAuditLog(validated<typeof auditLogQuerySchema>(req, 'query'));
  res.json({ data } satisfies ApiSuccess<Paginated<AuditEntry>>);
};

auditRouter.get(
  '/',
  requirePermission('audit:read'),
  validate({ query: auditLogQuerySchema }),
  list,
);
