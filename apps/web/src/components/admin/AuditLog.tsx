'use client';

import { useCallback } from 'react';
import { auditLogQuerySchema, type AuditEntry } from '@abaya/shared';
import { useLocale, useTranslations } from 'next-intl';
import { EmptyState } from '@/components/account/EmptyState';
import { LoadState } from '@/components/account/LoadState';
import { Pagination } from '@/components/product/Pagination';
import { Button, buttonClass } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Field';
import { useLoad } from '@/hooks/useLoad';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { listAuditLog } from '@/lib/admin';
import { formatDateTime } from '@/lib/formatters';
import { AdminPage } from './AdminPage';
import { AdminTable, cellClass } from './AdminTable';
import { listHref, type ListParams } from './ListTools';

/** What the API records changes to, for the filter. */
const ENTITIES = [
  'order',
  'product',
  'variant',
  'product_image',
  'category',
  'return',
  'shipping_zone',
  'settings',
  'role',
  'user',
] as const;

const PATH = '/admin/audit-log';

/** A message for a code the API sent, or the code itself if it's one we have no words for. */
function label(t: ReturnType<typeof useTranslations<'Admin.audit'>>, key: string, code: string) {
  return t.has(key as never) ? t(key as never) : code;
}

export function AuditLog({ params }: { params: ListParams }) {
  const t = useTranslations('Admin');
  return (
    <AdminPage title={t('nav.audit')} permission="audit:read">
      <p className="mb-6 max-w-2xl text-espresso/80">{t('audit.intro')}</p>
      <Filters params={params} />
      <Results params={params} />
    </AdminPage>
  );
}

function Filters({ params }: { params: ListParams }) {
  const t = useTranslations('Admin.audit');
  const tForms = useTranslations('Forms');
  const router = useRouter();
  const pathname = usePathname();
  const filtered = Boolean(params.entity || params.from || params.to);

  return (
    <form
      // Remounts when the address changes, so the fields show what's being listed.
      key={`${params.entity}|${params.from}|${params.to}`}
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const text = (name: string) => {
          const value = form.get(name);
          return typeof value === 'string' && value ? value : undefined;
        };
        router.push(
          listHref(pathname, params, {
            entity: text('entity'),
            from: text('from'),
            to: text('to'),
          }),
        );
      }}
      className="mb-7 flex flex-wrap items-end gap-x-5 gap-y-4"
    >
      <Select
        name="entity"
        label={t('entity')}
        defaultValue={params.entity ?? ''}
        className="min-w-48"
      >
        <option value="">{t('allEntities')}</option>
        {ENTITIES.map((entity) => (
          <option key={entity} value={entity}>
            {t(`entities.${entity}`)}
          </option>
        ))}
      </Select>
      <Input name="from" type="date" label={t('from')} defaultValue={params.from} dir="ltr" />
      <Input name="to" type="date" label={t('to')} defaultValue={params.to} dir="ltr" />
      <div className="flex items-center gap-3">
        <Button type="submit">{t('apply')}</Button>
        {filtered && (
          <Link href={PATH} className={buttonClass('outline')}>
            {tForms('cancel')}
          </Link>
        )}
      </div>
    </form>
  );
}

/** A day picked in the form, as the start or the end of that day. */
function boundary(day: string | undefined, end: boolean): string | undefined {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return undefined;
  const date = new Date(`${day}T${end ? '23:59:59.999' : '00:00:00'}`);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function Results({ params }: { params: ListParams }) {
  const t = useTranslations('Admin.audit');
  const { entity, from, to, page } = params;
  const load = useCallback(() => {
    const parsed = auditLogQuerySchema.safeParse({
      entity,
      from: boundary(from, false),
      to: boundary(to, true),
      page,
    });
    return listAuditLog(parsed.data ?? auditLogQuerySchema.parse({}));
  }, [entity, from, to, page]);
  const { data, failed, reload } = useLoad(load);

  if (!data || failed) return <LoadState failed={failed} onRetry={reload} />;
  if (data.data.length === 0) return <EmptyState title={t('emptyTitle')} text={t('emptyText')} />;
  return (
    <>
      <AuditRows entries={data.data} />
      <Pagination meta={data.meta} hrefFor={(n) => listHref(PATH, params, { page: String(n) })} />
    </>
  );
}

function AuditRows({ entries }: { entries: AuditEntry[] }) {
  const t = useTranslations('Admin.audit');
  const locale = useLocale();

  return (
    <AdminTable
      label={t('title')}
      columns={[
        { key: 'when', label: t('when') },
        { key: 'who', label: t('who') },
        { key: 'what', label: t('what') },
        { key: 'changes', label: t('changes'), wide: true },
      ]}
    >
      {entries.map((entry) => (
        <tr key={entry.id} className="align-top">
          <td className={cellClass()}>
            <time dateTime={entry.createdAt}>{formatDateTime(entry.createdAt, locale)}</time>
          </td>
          <td className={cellClass()}>
            {entry.admin ? <bdi>{entry.admin.fullName}</bdi> : t('removedAccount')}
          </td>
          <td className={cellClass()}>
            <p className="font-medium">{label(t, `actions.${entry.action}`, entry.action)}</p>
            <Subject entry={entry} />
            {reasonOf(entry) && (
              <p className="mt-1">
                <span className="font-medium">{t('reason')}: </span>
                <bdi>{reasonOf(entry)}</bdi>
              </p>
            )}
          </td>
          <td className={cellClass({ wide: true })}>
            <Changes entry={entry} />
          </td>
        </tr>
      ))}
    </AdminTable>
  );
}

/** Where the entry can be opened: the order or product it is about. */
const hrefOf = ({ entity, entityId }: AuditEntry) =>
  entityId && entity === 'order'
    ? `/admin/orders/${entityId}`
    : entityId && entity === 'product'
      ? `/admin/products/${entityId}`
      : null;

function Subject({ entry }: { entry: AuditEntry }) {
  const t = useTranslations('Admin.audit');
  const name = label(t, `entities.${entry.entity}`, entry.entity);
  const href = hrefOf(entry);
  // Ids are long; the start is enough to tell them apart.
  const short =
    entry.entityId && entry.entityId.length > 12 ? entry.entityId.slice(0, 8) : entry.entityId;
  const reference = short && (
    <bdi dir="ltr" className="tabular-nums">
      {short}
    </bdi>
  );
  return (
    <p className="text-espresso/80">
      {name}
      {reference && (
        <>
          {' · '}
          {href ? (
            <Link href={href} className="underline underline-offset-4">
              {reference}
            </Link>
          ) : (
            reference
          )}
        </>
      )}
    </p>
  );
}

const MAX_VALUE = 120;

function show(value: unknown): string {
  if (value === null || value === undefined) return '—';
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  return text.length > MAX_VALUE ? `${text.slice(0, MAX_VALUE)}…` : text;
}

/** Why the admin made the change, when they wrote it down. */
const reasonOf = ({ after }: AuditEntry) =>
  typeof after?.reason === 'string' && after.reason ? after.reason : null;

/** Field by field: the old value, then the new one. Only the fields the change touched. */
function Changes({ entry: { before, after } }: { entry: AuditEntry }) {
  const t = useTranslations('Admin.audit');
  // The reason is shown beside the action, not as one more changed field.
  const fields = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])].filter(
    (field) => field !== 'reason',
  );
  if (fields.length === 0) return <span aria-label={t('nothing')}>—</span>;

  return (
    <details>
      <summary className="cursor-pointer py-1 underline-offset-4 hover:underline">
        {t('fields', { count: fields.length })}
      </summary>
      <dl className="mt-2 space-y-2">
        {fields.map((field) => (
          <div key={field}>
            <dt className="text-sm font-medium" dir="ltr">
              {field}
            </dt>
            <dd className="flex flex-wrap items-baseline gap-x-2">
              {before && field in before && (
                <del className="text-burgundy/90">
                  <span className="sr-only">{t('was')} </span>
                  <bdi>{show(before[field])}</bdi>
                </del>
              )}
              {before && field in before && after && field in after && (
                <span aria-hidden="true" className="rtl:rotate-180">
                  →
                </span>
              )}
              {after && field in after && (
                <ins className="text-forest no-underline">
                  <span className="sr-only">{t('now')} </span>
                  <bdi>{show(after[field])}</bdi>
                </ins>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
