'use client';

import { useTranslations } from 'next-intl';
import { buttonClass } from '@/components/ui/Button';
import { useLoad } from '@/hooks/useLoad';
import { Link } from '@/i18n/navigation';
import { getOrders } from '@/lib/account';
import { EmptyState } from './EmptyState';
import { LoadState } from './LoadState';
import { OrderCard } from './OrderCard';

export function OrderHistory() {
  const t = useTranslations();
  const { data: orders, failed, reload } = useLoad(getOrders);

  return (
    <div className="max-w-4xl">
      <h2 className="mb-6 text-3xl">{t('Account.orders')}</h2>
      {!orders ? (
        <LoadState failed={failed} onRetry={reload} />
      ) : orders.length === 0 ? (
        <EmptyState title={t('Orders.emptyTitle')} text={t('Orders.emptyText')}>
          <Link href="/products" className={buttonClass()}>
            {t('Cart.shop')}
          </Link>
        </EmptyState>
      ) : (
        <ul className="space-y-6">
          {orders.map((order) => (
            <li key={order.id}>
              <OrderCard order={order} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
