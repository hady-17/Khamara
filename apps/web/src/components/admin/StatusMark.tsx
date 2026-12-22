import type { OrderStatus } from '@abaya/shared';
import { useTranslations } from 'next-intl';
import { cx } from '@/lib/utils';

/** How far along an order is: hollow when new, filling up, solid when done, crossed out if it ended. */
const FILL: Record<OrderStatus, string> = {
  PENDING: 'border-burgundy bg-transparent',
  CONFIRMED: 'border-foil bg-transparent',
  PROCESSING: 'border-foil bg-[linear-gradient(135deg,var(--color-foil)_50%,transparent_50%)]',
  SHIPPED: 'border-foil bg-foil',
  DELIVERED: 'border-forest bg-forest',
  RETURNED: 'border-espresso/50 bg-espresso/50',
  CANCELLED: 'border-espresso/50 bg-espresso/50',
};

/** Order status with the logo's diamond. The word always says it too, never colour alone. */
export function StatusMark({ status }: { status: OrderStatus }) {
  const t = useTranslations('Orders');
  const ended = status === 'CANCELLED' || status === 'RETURNED';
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap sm:gap-2.5">
      <span
        aria-hidden="true"
        className={cx('size-2.5 shrink-0 rotate-45 rounded-[2px] border-2', FILL[status])}
      />
      <span
        className={cx(status === 'PENDING' && 'font-medium text-burgundy', ended && 'opacity-75')}
      >
        {t(`status.${status}`)}
      </span>
    </span>
  );
}
