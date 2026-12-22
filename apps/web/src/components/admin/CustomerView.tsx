'use client';

import { useCallback, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { LoadState } from '@/components/account/LoadState';
import { Price } from '@/components/ui/Price';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Field';
import { useCan } from '@/hooks/useAuth';
import { useLoad } from '@/hooks/useLoad';
import { adjustLoyaltyPoints, getCustomer, type CustomerDetail } from '@/lib/admin';
import { ApiRequestError } from '@/lib/api';
import { formatDateTime } from '@/lib/formatters';
import { fieldText } from '@/lib/forms';
import { Link } from '@/i18n/navigation';
import { AdminPage, Sheet } from './AdminPage';
import { StatusMark } from './StatusMark';
import { PinDialog } from './PinDialog';

export function CustomerView({ id }: { id: string }) {
  const t = useTranslations('Admin.customers');
  const load = useCallback(() => getCustomer(id), [id]);
  const { data, failed, reload } = useLoad(load);

  return (
    <AdminPage
      title={data?.profile.fullName ?? t('title')}
      permission="customers:read"
      back={{ href: '/admin/customers', label: t('back') }}
    >
      {data ? (
        <CustomerSheets detail={data} onLoyaltyChange={reload} />
      ) : (
        <LoadState failed={failed} onRetry={reload} />
      )}
    </AdminPage>
  );
}

function CustomerSheets({
  detail,
  onLoyaltyChange,
}: {
  detail: CustomerDetail;
  onLoyaltyChange: () => void;
}) {
  const t = useTranslations('Admin.customers');
  const locale = useLocale();
  const can = useCan();
  const { profile, orders, loyalty } = detail;

  return (
    <div className="grid items-start gap-7 xl:grid-cols-[1.5fr_1fr]">
      {/* Left column */}
      <div className="space-y-7">
        {/* Profile */}
        <Sheet title={profile.fullName}>
          <dl className="space-y-2 text-sm">
            <div className="flex gap-3">
              <dt className="shrink-0 text-espresso/70">{t('email')}</dt>
              <dd>
                <bdi dir="ltr">
                  <a href={`mailto:${profile.email}`} className="underline underline-offset-4">
                    {profile.email}
                  </a>
                </bdi>
              </dd>
            </div>
            {profile.phone && (
              <div className="flex gap-3">
                <dt className="shrink-0 text-espresso/70">{t('phone')}</dt>
                <dd>
                  <bdi dir="ltr">
                    <a href={`tel:${profile.phone}`} className="underline underline-offset-4">
                      {profile.phone}
                    </a>
                  </bdi>
                </dd>
              </div>
            )}
          </dl>
        </Sheet>

        {/* Orders */}
        <Sheet title={t('ordersTitle')}>
          {orders.length === 0 ? (
            <p className="text-espresso/70">{t('noOrders')}</p>
          ) : (
            <ul className="divide-y divide-foil/20">
              {[...orders]
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                .map((order) => (
                  <li
                    key={order.id}
                    className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3"
                  >
                    <div>
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="font-medium underline underline-offset-4"
                      >
                        #{order.orderNumber}
                      </Link>
                      <span className="ms-3 text-sm text-espresso/70">
                        {formatDateTime(order.createdAt, locale)}
                      </span>
                    </div>
                    <div className="flex items-center gap-4">
                      <StatusMark status={order.status} />
                      <Price amount={order.total} />
                    </div>
                  </li>
                ))}
            </ul>
          )}
        </Sheet>
      </div>

      {/* Right column */}
      <div className="space-y-7">
        <Sheet title={t('loyaltyTitle')}>
          <dl className="mb-5 space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-espresso/70">{t('cardNumber')}</dt>
              <dd>
                <bdi dir="ltr">{loyalty.cardNumber}</bdi>
              </dd>
            </div>
            <div className="flex justify-between gap-4 text-lg font-semibold">
              <dt>{t('balance')}</dt>
              <dd>
                <bdi dir="ltr">{loyalty.pointsBalance} pts</bdi>
              </dd>
            </div>
          </dl>

          {can('loyalty:write') && (
            <AdjustPointsForm userId={profile.id} onDone={onLoyaltyChange} />
          )}

          {loyalty.transactions.length > 0 && (
            <>
              <h3 className="mt-6 mb-3 font-medium">{t('txHistory')}</h3>
              <ul className="space-y-2">
                {loyalty.transactions.map((tx) => (
                  <li key={tx.id} className="flex items-center justify-between gap-4 text-sm">
                    <div>
                      <span className={tx.points > 0 ? 'text-forest' : 'text-burgundy'}>
                        {tx.points > 0 ? '+' : ''}
                        <bdi dir="ltr">{tx.points}</bdi>
                      </span>
                      {tx.note && <span className="ms-2 text-espresso/70">{tx.note}</span>}
                    </div>
                    <span className="text-espresso/60">{formatDateTime(tx.createdAt, locale)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Sheet>
      </div>
    </div>
  );
}

function AdjustPointsForm({ userId, onDone }: { userId: string; onDone: () => void }) {
  const t = useTranslations('Admin.customers');
  const [showPin, setShowPin] = useState(false);
  const [pendingInput, setPendingInput] = useState<{ points: number; note: string } | null>(null);
  const [error, setError] = useState('');

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const pointsStr = fieldText(form, 'points');
    const note = fieldText(form, 'note');
    const points = parseInt(pointsStr, 10);
    if (!points || isNaN(points)) return;
    setPendingInput({ points, note });
    setShowPin(true);
  }

  async function onPinConfirm(pin: string) {
    if (!pendingInput) return;
    setError('');
    try {
      await adjustLoyaltyPoints(userId, {
        points: pendingInput.points,
        note: pendingInput.note,
        pin,
      });
      setShowPin(false);
      setPendingInput(null);
      onDone();
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 401) throw err;
      setError(t('adjustFailed'));
    }
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-3 border-t border-foil/30 pt-5">
        <h3 className="font-medium">{t('adjustPoints')}</h3>
        <Input name="points" label={t('adjustAmount')} type="number" required />
        <Textarea name="note" label={t('adjustNote')} maxLength={500} />
        {error && (
          <p role="alert" className="text-sm font-medium text-burgundy">
            {error}
          </p>
        )}
        <Button type="submit" variant="outline">
          {t('adjustSubmit')}
        </Button>
      </form>

      {showPin && pendingInput && (
        <PinDialog
          title={t('adjustTitle')}
          description={`${pendingInput.points > 0 ? '+' : ''}${pendingInput.points} pts`}
          onConfirm={onPinConfirm}
          onClose={() => setShowPin(false)}
        />
      )}
    </>
  );
}
