import { setRequestLocale } from 'next-intl/server';
import { OrderList } from '@/components/admin/OrderList';
import { resolveLocale } from '@/i18n/locale';
import { firstValue, type SearchParams } from '@/lib/catalog';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<SearchParams> };

export default async function Page({ params, searchParams }: Props) {
  setRequestLocale(resolveLocale((await params).locale));
  const { q, status, page } = await searchParams;
  return (
    <OrderList params={{ q: firstValue(q), status: firstValue(status), page: firstValue(page) }} />
  );
}
