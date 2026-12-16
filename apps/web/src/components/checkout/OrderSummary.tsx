import type { ShippingZone } from '@abaya/shared';
import { useLocale, useTranslations } from 'next-intl';
import { Price } from '@/components/ui/Price';
import { localName } from '@/lib/formatters';
import { colorLabel, sizeLabel } from '@/lib/variants';
import { subtotalOf, unitPrice, type CartLine } from '@/stores/cartStore';

type Props = {
  lines: CartLine[];
  /** Unknown until a governorate is chosen. */
  zone: ShippingZone | undefined;
};

export function OrderSummary({ lines, zone }: Props) {
  const t = useTranslations('Checkout');
  const tCart = useTranslations('Cart');
  const tDelivery = useTranslations('Delivery');
  const locale = useLocale();
  const subtotal = subtotalOf(lines);
  const row = 'flex justify-between gap-4';

  return (
    <>
      <h2 className="text-2xl">{t('summary')}</h2>
      <ul className="my-5 space-y-3 border-y border-foil/50 py-5">
        {lines.map((line) => (
          <li key={line.variant.id} className={row}>
            <span>
              {localName(line.product, locale)} <bdi dir="ltr">× {line.quantity}</bdi>
              <span className="block text-espresso/80">
                {colorLabel(line.variant.color, locale)} · {sizeLabel(line.variant.size, locale)}
              </span>
            </span>
            <Price amount={unitPrice(line) * line.quantity} />
          </li>
        ))}
      </ul>
      <dl className="space-y-2">
        <div className={row}>
          <dt>{tCart('subtotal')}</dt>
          <dd>
            <Price amount={subtotal} />
          </dd>
        </div>
        <div className={row}>
          <dt>
            {t('delivery')}
            {zone && (
              <span className="block text-espresso/80">
                {tDelivery('time')}{' '}
                {tDelivery('days', { count: zone.estDays, n: String(zone.estDays) })}
              </span>
            )}
          </dt>
          <dd>{zone ? <Price amount={zone.fee} /> : t('deliveryPending')}</dd>
        </div>
        {/* A total without delivery would be the wrong number to remember */}
        {zone && (
          <div className={`${row} pt-2 text-xl font-bold`}>
            <dt>{t('total')}</dt>
            <dd>
              <Price amount={subtotal + zone.fee} />
            </dd>
          </div>
        )}
      </dl>
    </>
  );
}
