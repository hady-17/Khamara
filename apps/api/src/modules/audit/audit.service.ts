import { type Prisma, prisma } from '@abaya/db';
import {
  paginationMeta,
  type AuditEntry,
  type Paginated,
  type auditLogQuerySchema,
} from '@abaya/shared';
import type { z } from 'zod';

const include = {
  admin: { select: { id: true, fullName: true } },
} satisfies Prisma.AuditLogInclude;
type Row = Prisma.AuditLogGetPayload<{ include: typeof include }>;

const asObject = (value: Prisma.JsonValue): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null;

const toEntry = (row: Row): AuditEntry => ({
  id: row.id,
  action: row.action,
  entity: row.entity,
  entityId: row.entityId,
  before: asObject(row.before),
  after: asObject(row.after),
  admin: row.admin,
  ip: row.ip,
  requestId: row.requestId,
  createdAt: row.createdAt.toISOString(),
});

export async function listAuditLog({
  page,
  pageSize,
  entity,
  entityId,
  adminId,
  action,
  from,
  to,
}: z.infer<typeof auditLogQuerySchema>): Promise<Paginated<AuditEntry>> {
  const where: Prisma.AuditLogWhereInput = {
    ...(entity && { entity }),
    ...(entityId && { entityId }),
    ...(adminId && { adminId }),
    ...(action && { action: { startsWith: action } }),
    ...((from || to) && {
      createdAt: { ...(from && { gte: new Date(from) }), ...(to && { lte: new Date(to) }) },
    }),
  };
  const [rows, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.auditLog.count({ where }),
  ]);
  return { data: rows.map(toEntry), meta: paginationMeta(page, pageSize, total) };
}
