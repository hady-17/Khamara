'use client';

import { useTranslations } from 'next-intl';
import { buttonClass } from '@/components/ui/Button';
import { Price } from '@/components/ui/Price';
import { Link } from '@/i18n/navigation';
import { cx } from '@/lib/utils';
import { countItems, subtotalOf, useCartStore } from '@/stores/cartStore';

type Props = { onNavigate?: () => void; className?: string };

/** The running total on a kraft paper ticket. */
export function CartTicket({ onNavigate, className }: Props) {
  const t = useTranslations('Cart');
  const lines = useCartStore((s) => s.lines);
  const count = countItems(lines);

  return (
    <div className={cx('text-espresso', className)}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-2xl">{t('ticket')}</h2>
        <p>{t('piecesCount', { count, n: String(count) })}</p>
      </div>
      {/* Stitched line */}
      <hr className="my-4 border-t-2 border-dashed border-foil" />
      <p className="flex items-baseline justify-between gap-4">
        <span>{t('subtotal')}</span>
        <Price amount={subtotalOf(lines)} className="font-display text-4xl" />
      </p>
      <p className="mt-1">{t('shippingNote')}</p>
      <Link href="/checkout" onClick={onNavigate} className={buttonClass('primary', 'mt-5 w-full')}>
        {t('checkout')}
      </Link>
    </div>
  );
}
