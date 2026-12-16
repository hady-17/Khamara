'use client';

import { useTranslations } from 'next-intl';
import { buttonClass } from '@/components/ui/Button';
import { useUser } from '@/hooks/useAuth';
import { useLoad } from '@/hooks/useLoad';
import { Link } from '@/i18n/navigation';
import { getOrders } from '@/lib/account';
import { EmptyState } from './EmptyState';
import { LoadState } from './LoadState';
import { OrderCard } from './OrderCard';
import { ProfileForm } from './ProfileForm';

export function Overview() {
  const t = useTranslations();
  const user = useUser();
  const { data: orders, failed, reload } = useLoad(getOrders);
  const latest = orders?.[0];

  return (
    <div className="grid items-start gap-x-16 gap-y-14 lg:grid-cols-[1.5fr_1fr]">
      <section>
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 className="text-3xl">{t('Account.latestOrder')}</h2>
          {latest && (
            <Link
              href="/account/orders"
              className="font-medium text-foil-deep underline underline-offset-4"
            >
              {t('Account.allOrders')}
            </Link>
          )}
        </div>
        {!orders ? (
          <LoadState failed={failed} onRetry={reload} />
        ) : latest ? (
          <OrderCard order={latest} />
        ) : (
          <EmptyState title={t('Orders.emptyTitle')} text={t('Orders.emptyText')}>
            <Link href="/products" className={buttonClass()}>
              {t('Cart.shop')}
            </Link>
          </EmptyState>
        )}
      </section>
      {user && (
        <section>
          <h2 className="mb-6 text-3xl">{t('Account.details')}</h2>
          <ProfileForm user={user} />
        </section>
      )}
    </div>
  );
}
