import type { Order } from '@abaya/shared';
import { useLocale, useTranslations } from 'next-intl';
import { Price } from '@/components/ui/Price';
import { Link } from '@/i18n/navigation';
import { formatDay } from '@/lib/formatters';
import { AdminTable, cellClass } from './AdminTable';
import { StatusMark } from './StatusMark';

/** Orders as a table. The whole row opens the order. */
export function OrderRows({ orders }: { orders: Order[] }) {
  const t = useTranslations('Admin.orders');
  const tAdmin = useTranslations('Admin');
  const tRegions = useTranslations('Regions');
  const locale = useLocale();

  return (
    <AdminTable
      label={tAdmin('nav.orders')}
      columns={[
        { key: 'number', label: t('number') },
        { key: 'customer', label: t('customer') },
        { key: 'region', label: t('region'), wide: true },
        { key: 'placed', label: t('placed'), wide: true },
        { key: 'status', label: t('status') },
        { key: 'total', label: t('total'), end: true },
      ]}
    >
      {orders.map(({ id, orderNumber, addressSnapshot: to, createdAt, status, total }) => (
        <tr key={id} className="relative hover:bg-champagne/30">
          <td className={cellClass()}>
            <Link
              href={`/admin/orders/${id}`}
              className="font-medium tabular-nums after:absolute after:inset-0"
            >
              {orderNumber}
            </Link>
          </td>
          <td className={cellClass()}>
            <bdi>{to.fullName}</bdi>
          </td>
          <td className={cellClass({ wide: true })}>{tRegions(to.region)}</td>
          <td className={cellClass({ wide: true })}>{formatDay(createdAt, locale)}</td>
          <td className={cellClass()}>
            <StatusMark status={status} />
          </td>
          <td className={cellClass({ end: true })}>
            <Price amount={total} />
          </td>
        </tr>
      ))}
    </AdminTable>
  );
}
