'use client';

import type { Order } from '@abaya/shared';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { Price } from '@/components/ui/Price';
import { Link } from '@/i18n/navigation';
import { formatDate, localName } from '@/lib/formatters';
import { colorLabel, sizeLabel } from '@/lib/variants';
import { OrderThread } from './OrderThread';

export function OrderCard({ order }: { order: Order }) {
  const t = useTranslations('Orders');
  const tCheckout = useTranslations('Checkout');
  const tCart = useTranslations('Cart');
  const tRegions = useTranslations('Regions');
  const locale = useLocale();
  const { line1, line2, city, region } = order.addressSnapshot;
  const isOver = order.status === 'CANCELLED' || order.status === 'RETURNED';
  const row = 'flex justify-between gap-4';

  return (
    <article className="rounded-2xl border border-foil/30 bg-paper p-5 shadow-rest sm:p-7">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h3 className="text-2xl">{t('order', { number: order.orderNumber })}</h3>
        <p className="text-espresso/80">{formatDate(order.createdAt, locale)}</p>
      </div>
      {isOver ? (
        <p className="mt-3 font-medium text-burgundy">{t(`status.${order.status}`)}</p>
      ) : (
        <div className="mt-6">
          <OrderThread status={order.status} />
        </div>
      )}

      <ul className="mt-6 space-y-4 border-t border-foil/40 pt-5">
        {order.items.map(({ id, quantity, lineTotal, productSnapshot: piece }) => (
          <li key={id} className="flex gap-4">
            <div className="relative aspect-[5/7] w-14 shrink-0 overflow-hidden rounded-lg bg-champagne">
              {piece.imageUrl && (
                <Image src={piece.imageUrl} alt="" fill sizes="56px" className="object-cover" />
              )}
            </div>
            <div className="grow">
              <Link href={`/products/${piece.slug}`} className="font-medium hover:underline">
                {localName(piece, locale)}
              </Link>
              <p className="text-espresso/80">
                {colorLabel(piece.color, locale)} · {sizeLabel(piece.size, locale)} ·{' '}
                <bdi dir="ltr">× {quantity}</bdi>
              </p>
            </div>
            <Price amount={lineTotal} />
          </li>
        ))}
      </ul>

      <div className="mt-5 grid gap-x-10 gap-y-5 border-t border-foil/40 pt-5 sm:grid-cols-2">
        <div>
          <p className="font-medium">{t('deliverTo')}</p>
          <p>
            {[line1, line2, city, tRegions(region)]
              .filter(Boolean)
              .join(locale === 'ar' ? '، ' : ', ')}
          </p>
        </div>
        <dl className="space-y-1">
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
          <div className={`${row} text-lg font-bold`}>
            <dt>{tCheckout('total')}</dt>
            <dd>
              <Price amount={order.total} />
            </dd>
          </div>
        </dl>
      </div>
    </article>
  );
}
