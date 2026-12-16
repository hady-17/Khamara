import type { Order } from '@abaya/shared';
import { useLocale, useTranslations } from 'next-intl';
import { buttonClass } from '@/components/ui/Button';
import { Price } from '@/components/ui/Price';
import { Link } from '@/i18n/navigation';

type Props = {
  order: Order;
  /** True when it was placed on an account, where it can be followed. */
  inAccount: boolean;
};

export function OrderConfirmation({ order, inAccount }: Props) {
  const t = useTranslations('Checkout');
  const tRegions = useTranslations('Regions');
  const comma = useLocale() === 'ar' ? '، ' : ', ';
  const { fullName, phone, line1, line2, city, region } = order.addressSnapshot;

  return (
    <section
      role="status"
      className="foil-inset mx-auto max-w-2xl rounded-2xl bg-kraft px-8 py-14 text-center shadow-feature sm:px-16"
    >
      <h1 className="text-4xl leading-snug">{t('confirmedTitle', { name: fullName })}</h1>
      <p className="mt-4 text-lg">
        {t.rich('confirmedText', {
          number: () => <strong>{order.orderNumber}</strong>,
          phone: () => <bdi dir="ltr">{phone}</bdi>,
        })}
      </p>
      <dl className="my-8 space-y-4">
        <div>
          <dt className="font-medium">{t('deliverTo')}</dt>
          <dd>{[line1, line2, city, tRegions(region)].filter(Boolean).join(comma)}</dd>
        </div>
        <div>
          <dt className="font-medium">{t('due')}</dt>
          <dd className="text-2xl">
            <Price amount={order.total} />
          </dd>
        </div>
      </dl>
      <div className="flex flex-wrap justify-center gap-3">
        {inAccount && (
          <Link href="/account/orders" className={buttonClass()}>
            {t('track')}
          </Link>
        )}
        <Link href="/products" className={buttonClass(inAccount ? 'outline' : 'primary')}>
          {t('continue')}
        </Link>
      </div>
    </section>
  );
}
