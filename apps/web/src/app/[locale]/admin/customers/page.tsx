import { setRequestLocale } from 'next-intl/server';
import { CustomerList } from '@/components/admin/CustomerList';
import { resolveLocale } from '@/i18n/locale';
import { firstValue, type SearchParams } from '@/lib/catalog';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<SearchParams> };

export default async function Page({ params, searchParams }: Props) {
  setRequestLocale(resolveLocale((await params).locale));
  const { q } = await searchParams;
  return <CustomerList q={firstValue(q)} />;
}
