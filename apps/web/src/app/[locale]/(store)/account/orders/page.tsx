import { setRequestLocale } from 'next-intl/server';
import { OrderHistory } from '@/components/account/OrderHistory';
import { resolveLocale } from '@/i18n/locale';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale(resolveLocale((await params).locale));
  return <OrderHistory />;
}
