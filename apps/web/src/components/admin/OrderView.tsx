'use client';

import { useCallback, useState } from 'react';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { LoadState } from '@/components/account/LoadState';
import { Price } from '@/components/ui/Price';
import { useCan } from '@/hooks/useAuth';
import { useLoad } from '@/hooks/useLoad';
import { getOrder, type AdminOrder } from '@/lib/admin';
import { formatDateTime, localName } from '@/lib/formatters';
import { colorLabel, sizeLabel } from '@/lib/variants';
import { AdminPage, Sheet } from './AdminPage';
import { OrderActions } from './OrderActions';
import { OrderEdit } from './OrderEdit';
import { ReturnPanel } from './ReturnPanel';
import { StatusMark } from './StatusMark';

export function OrderView({ id }: { id: string }) {
  const t = useTranslations('Admin');
  const tOrders = useTranslations('Orders');
  const load = useCallback(() => getOrder(id), [id]);
  const { data, failed, reload } = useLoad(load);
  // The order as the last change left it, which is newer than what was loaded.
  const [changed, setChanged] = useState<AdminOrder>();
  const order = changed ?? data;

  return (
    <AdminPage
      permission="orders:read"
      back={{ href: '/admin/orders', label: t('nav.orders') }}
      title={order ? tOrders('order', { number: order.orderNumber }) : t('nav.orders')}
    >
      {order ? (
        <OrderSheets order={order} onChange={setChanged} />
      ) : (
        <LoadState failed={failed} onRetry={reload} />
      )}
    </AdminPage>
  );
}

type SheetsProps = { order: AdminOrder; onChange: (order: AdminOrder) => void };

function OrderSheets({ order, onChange }: SheetsProps) {
  const t = useTranslations('Admin.orders');
  const tCart = useTranslations('Cart');
  const tCheckout = useTranslations('Checkout');
  const tRegions = useTranslations('Regions');
  const tOrders = useTranslations('Orders');
  const locale = useLocale();
  const can = useCan();
  const { fullName, phone, line1, line2, city, region } = order.addressSnapshot;
  const payment = order.payments[0];
  const row = 'flex justify-between gap-4';
  const canEdit =
    can('orders:write') && (order.status === 'PENDING' || order.status === 'CONFIRMED');
  const canReturn = can('orders:write') && order.status === 'DELIVERED';

  return (
    <div className="grid items-start gap-7 xl:grid-cols-[1.5fr_1fr]">
      <div className="space-y-7">
        <Sheet
          title={
            <span className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
              <span className="font-sans text-lg">
                <StatusMark status={order.status} />
              </span>
              <span className="font-sans text-base font-normal text-espresso/80">
                {formatDateTime(order.createdAt, locale)}
              </span>
            </span>
          }
        >
          <OrderActions order={order} onChange={onChange} />
        </Sheet>

        <Sheet title={t('pieces')}>
          <ul className="space-y-4">
            {order.items.map(({ id, quantity, lineTotal, productSnapshot: piece }) => (
              <li key={id} className="flex gap-4">
                <div className="relative aspect-[5/7] w-16 shrink-0 overflow-hidden rounded-lg bg-champagne">
                  {piece.imageUrl && (
                    <Image src={piece.imageUrl} alt="" fill sizes="64px" className="object-cover" />
                  )}
                </div>
                <div className="grow">
                  <p className="font-medium">{localName(piece, locale)}</p>
                  <p>
                    {colorLabel(piece.color, locale)} · {sizeLabel(piece.size, locale)} ·{' '}
                    <bdi dir="ltr">× {quantity}</bdi>
                  </p>
                  <p className="text-sm break-words text-espresso/75">
                    <bdi dir="ltr">{piece.sku}</bdi>
                  </p>
                </div>
                <Price amount={lineTotal} />
              </li>
            ))}
          </ul>
          <dl className="mt-6 space-y-1.5 border-t border-foil/40 pt-5">
            <div className={row}>
              <dt>{tCart('subtotal')}</dt>
              <dd>
                <Price amount={order.subtotal} />
              </dd>
            </div>
            <div className={row}>
              <dt>{tCheckout('delivery')}</dt>
              <dd>
                <Price amount={order.shippingFee} />
              </dd>
            </div>
            <div className={`${row} text-xl font-bold`}>
              <dt>{tCheckout('total')}</dt>
              <dd>
                <Price amount={order.total} />
              </dd>
            </div>
            {payment && (
              <div className={`${row} pt-2`}>
                <dt>{t('payment')}</dt>
                <dd>{t(`paymentStatus.${payment.status}`)}</dd>
              </div>
            )}
          </dl>
        </Sheet>

        {canEdit && (
          <Sheet title={t('editTitle')}>
            <OrderEdit order={order} onChange={onChange} />
          </Sheet>
        )}

        {canReturn && (
          <Sheet title={t('returnTitle')}>
            <ReturnPanel order={order} />
          </Sheet>
        )}
      </div>

      <div className="space-y-7">
        <Sheet title={t('deliverTo')}>
          <p className="text-lg font-medium">
            <bdi>{fullName}</bdi>
          </p>
          <address className="mt-1 not-italic">
            {[line1, line2, city, tRegions(region)]
              .filter((part, at, all) => part && all.indexOf(part) === at)
              .map((part) => (
                <span key={part} className="block">
                  {part}
                </span>
              ))}
          </address>
          <h3 className="mt-5 mb-1 text-lg">{t('contact')}</h3>
          <a href={`tel:${phone}`} className="inline-block py-1.5 underline underline-offset-4">
            <bdi dir="ltr">{phone}</bdi>
          </a>
          {order.email && (
            <a
              href={`mailto:${order.email}`}
              className="block py-1.5 break-all underline underline-offset-4"
            >
              <bdi dir="ltr">{order.email}</bdi>
            </a>
          )}
          {order.notes && (
            <>
              <h3 className="mt-5 mb-1 text-lg">{t('customerNote')}</h3>
              <p className="whitespace-pre-line">{order.notes}</p>
            </>
          )}
        </Sheet>

        <Sheet title={t('history')}>
          <ol>
            {[...order.events].reverse().map((event) => (
              <li
                key={event.id}
                className="relative ps-7 pb-5 before:absolute before:start-[0.3125rem] before:top-3 before:h-full before:w-px before:bg-foil after:absolute after:start-0 after:top-1.5 after:size-[0.6875rem] after:rotate-45 after:rounded-[2px] after:bg-foil last:pb-0 last:before:hidden"
              >
                <p className="font-medium">{tOrders(`status.${event.toStatus}`)}</p>
                <p className="text-espresso/80">{formatDateTime(event.createdAt, locale)}</p>
                {event.note && <p className="mt-1 whitespace-pre-line">{event.note}</p>}
              </li>
            ))}
          </ol>
        </Sheet>
      </div>
    </div>
  );
}
