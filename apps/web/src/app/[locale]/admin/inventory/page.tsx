import { setRequestLocale } from 'next-intl/server';
import { InventoryList } from '@/components/admin/InventoryList';
import { resolveLocale } from '@/i18n/locale';
import { firstValue, type SearchParams } from '@/lib/catalog';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<SearchParams> };

export default async function Page({ params, searchParams }: Props) {
  setRequestLocale(resolveLocale((await params).locale));
  const { q, show, page } = await searchParams;
  return (
    <InventoryList params={{ q: firstValue(q), show: firstValue(show), page: firstValue(page) }} />
  );
}
