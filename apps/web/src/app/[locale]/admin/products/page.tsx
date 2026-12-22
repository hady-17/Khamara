import { setRequestLocale } from 'next-intl/server';
import { ProductList } from '@/components/admin/ProductList';
import { resolveLocale } from '@/i18n/locale';
import { firstValue, type SearchParams } from '@/lib/catalog';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<SearchParams> };

export default async function Page({ params, searchParams }: Props) {
  setRequestLocale(resolveLocale((await params).locale));
  const { q, isActive, page } = await searchParams;
  return (
    <ProductList
      params={{ q: firstValue(q), isActive: firstValue(isActive), page: firstValue(page) }}
    />
  );
}
