import type { ShippingZone } from '@abaya/shared';
import { useLocale, useTranslations } from 'next-intl';
import { Price } from '@/components/ui/Price';
import { localName } from '@/lib/formatters';

/** What delivery costs and how long it takes, per zone. */
export function DeliveryTable({ zones }: { zones: ShippingZone[] }) {
  const t = useTranslations('Delivery');
  const locale = useLocale();
  const head = 'pe-3 pb-2 text-start font-medium';
  const cell = 'py-2.5 pe-3 text-start font-normal';

  return (
    <table className="w-full">
      <thead>
        <tr className="border-b border-foil">
          <th scope="col" className={head}>
            {t('region')}
          </th>
          <th scope="col" className={head}>
            {t('fee')}
          </th>
          <th scope="col" className={head}>
            {t('time')}
          </th>
        </tr>
      </thead>
      <tbody>
        {zones.map((zone) => (
          <tr key={zone.id} className="border-b border-foil/40">
            <th scope="row" className={cell}>
              {localName(zone, locale)}
            </th>
            <td className={cell}>
              <Price amount={zone.fee} />
            </td>
            <td className={cell}>{t('days', { count: zone.estDays, n: String(zone.estDays) })}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
