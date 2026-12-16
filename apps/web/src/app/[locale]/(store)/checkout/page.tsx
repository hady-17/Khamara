import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { CheckoutForm } from '@/components/checkout/CheckoutForm';
import { Ambient } from '@/components/ui/Ambient';
import { resolveLocale } from '@/i18n/locale';
import { getShippingZones } from '@/lib/api';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = resolveLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: 'Checkout' });
  return { title: t('title'), robots: { index: false } };
}

export default async function CheckoutPage({ params }: Props) {
  setRequestLocale(resolveLocale((await params).locale));
  return (
    <div className="relative isolate">
      <Ambient scene="hush" />
      <div className="page py-10 lg:py-14">
        <CheckoutForm zones={await getShippingZones()} />
      </div>
    </div>
  );
}
