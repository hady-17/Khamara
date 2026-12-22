'use client';

import { useCallback } from 'react';
import { ORDER_STATUSES, orderListQuerySchema } from '@abaya/shared';
import { useTranslations } from 'next-intl';
import { EmptyState } from '@/components/account/EmptyState';
import { LoadState } from '@/components/account/LoadState';
import { Pagination } from '@/components/product/Pagination';
import { useCan } from '@/hooks/useAuth';
import { useLoad } from '@/hooks/useLoad';
import { listOrders } from '@/lib/admin';
import { Link } from '@/i18n/navigation';
import { AdminPage } from './AdminPage';
import { listHref, ListSearch, ListTabs, type ListParams } from './ListTools';
import { OrderRows } from './OrderRows';

export function OrderList({ params }: { params: ListParams }) {
  const t = useTranslations('Admin');
  const tOrders = useTranslations('Orders');
  const can = useCan();
  return (
    <AdminPage
      title={t('nav.orders')}
      permission="orders:read"
      action={
        can('orders:write') ? (
          <Link
            href="/admin/orders/new"
            className="rounded-xl bg-forest px-5 py-2.5 text-sm font-medium text-ivory hover:bg-forest/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
          >
            {t('orders.new')}
          </Link>
        ) : undefined
      }
    >
      <div className="mb-6 space-y-4">
        <ListSearch params={params} label={t('orders.searchLabel')} />
        <ListTabs
          params={params}
          name="status"
          label={t('orders.status')}
          tabs={[
            { value: undefined, label: t('all') },
            ...ORDER_STATUSES.map((value) => ({ value, label: tOrders(`status.${value}`) })),
          ]}
        />
      </div>
      <Results params={params} />
    </AdminPage>
  );
}

function Results({ params }: { params: ListParams }) {
  const t = useTranslations('Admin.orders');
  const { q, status, page } = params;
  const load = useCallback(() => {
    const parsed = orderListQuerySchema.safeParse({ q, status, page });
    return listOrders(parsed.data ?? orderListQuerySchema.parse({}));
  }, [q, status, page]);
  const { data, failed, reload } = useLoad(load);

  if (!data || failed) return <LoadState failed={failed} onRetry={reload} />;
  if (data.data.length === 0) return <EmptyState title={t('emptyTitle')} text={t('emptyText')} />;
  return (
    <>
      <OrderRows orders={data.data} />
      <Pagination
        meta={data.meta}
        hrefFor={(n) => listHref('/admin/orders', params, { page: String(n) })}
      />
    </>
  );
}
