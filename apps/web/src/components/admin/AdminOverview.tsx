'use client';

import { useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { LoadState } from '@/components/account/LoadState';
import { ChevronIcon } from '@/components/ui/icons';
import { Price } from '@/components/ui/Price';
import { useCan } from '@/hooks/useAuth';
import { useLoad } from '@/hooks/useLoad';
import { Link } from '@/i18n/navigation';
import { getDashboard, listInventory, type Dashboard } from '@/lib/admin';
import { LOW_STOCK } from '@/lib/catalog';
import { cx } from '@/lib/utils';
import { AdminPage, Sheet } from './AdminPage';
import { OrderRows } from './OrderRows';
import { SalesChart } from './SalesChart';

const TODO = ['PENDING', 'CONFIRMED', 'PROCESSING'] as const;

export function AdminOverview() {
  const t = useTranslations('Admin');
  return (
    <AdminPage title={t('nav.overview')} permission="dashboard:read">
      <Content />
    </AdminPage>
  );
}

function Content() {
  const t = useTranslations('Admin.overview');
  const canSeeStock = useCan()('inventory:read');
  const load = useCallback(async () => {
    const [dashboard, low] = await Promise.all([
      getDashboard(),
      canSeeStock ? listInventory({ maxAvailable: LOW_STOCK, page: 1, pageSize: 1 }) : null,
    ]);
    return { dashboard, lowStock: low && low.meta.total };
  }, [canSeeStock]);
  const { data, failed, reload } = useLoad(load);

  if (!data) return <LoadState failed={failed} onRetry={reload} />;
  const { dashboard, lowStock } = data;
  const plural = (count: number) => ({ count, n: String(count) });

  return (
    <div className="space-y-8">
      <section>
        <h2 className="sr-only">{t('todo')}</h2>
        {/* What's waiting comes before how things went. */}
        <ul className="grid overflow-hidden rounded-2xl bg-forest text-ivory shadow-feature sm:grid-cols-2 xl:grid-cols-4">
          {TODO.map((status) => (
            <TodoItem
              key={status}
              href={`/admin/orders?status=${status}`}
              count={dashboard.statusCounts[status]}
              text={t(status, plural(dashboard.statusCounts[status]))}
            />
          ))}
          {lowStock !== null && (
            <TodoItem
              href="/admin/inventory?show=low"
              count={lowStock}
              text={t('lowStock', plural(lowStock))}
              hint={t('lowStockHint', plural(LOW_STOCK))}
            />
          )}
        </ul>
      </section>

      <Sheet title={t('sales')}>
        <SalesTotal dashboard={dashboard} />
        <SalesChart days={dashboard.days} />
        <p className="mt-3 text-sm text-espresso/80">{t('note')}</p>
      </Sheet>

      <section>
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 className="text-2xl">{t('recent')}</h2>
          <Link
            href="/admin/orders"
            className="font-medium text-foil-deep underline underline-offset-4"
          >
            {t('allOrders')}
          </Link>
        </div>
        <OrderRows orders={dashboard.recentOrders} />
      </section>
    </div>
  );
}

type TodoProps = { href: string; count: number; text: string; hint?: string };

function TodoItem({ href, count, text, hint }: TodoProps) {
  return (
    <li className="border-ivory/15 max-sm:not-last:border-b sm:not-last:border-e">
      <Link
        href={href}
        className="group flex h-full items-start justify-between gap-3 p-5 hover:bg-ivory/10 focus-visible:-outline-offset-4 focus-visible:outline-foil-light sm:p-6"
      >
        <span className={cx('text-lg leading-snug', count === 0 && 'opacity-75')}>
          {text}
          {hint && count > 0 && <span className="block text-sm opacity-85">{hint}</span>}
        </span>
        <ChevronIcon className="mt-0.5 size-5 shrink-0 text-foil-light transition-transform group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1" />
      </Link>
    </li>
  );
}

function SalesTotal({ dashboard: { days, previousSales } }: { dashboard: Dashboard }) {
  const t = useTranslations('Admin.overview');
  const sales = days.reduce((sum, d) => sum + d.sales, 0);
  const orders = days.reduce((sum, d) => sum + d.orders, 0);
  const change = previousSales > 0 ? Math.round((sales / previousSales - 1) * 100) : null;

  function comparison() {
    if (change === null) return null; // nothing to compare with yet
    if (change === 0) return t('same');
    const percent = `${Math.abs(change)}%`;
    return change > 0 ? t('up', { percent }) : t('down', { percent });
  }

  return (
    <div className="-mt-2 mb-4 flex flex-wrap items-baseline gap-x-6 gap-y-1">
      <p className="font-display text-5xl">
        <Price amount={sales} />
      </p>
      <p>
        {t('orders', { count: orders, n: String(orders) })}
        <span className="block text-espresso/80">{comparison()}</span>
      </p>
    </div>
  );
}
