import { setRequestLocale } from 'next-intl/server';
import { CustomerView } from '@/components/admin/CustomerView';
import { resolveLocale } from '@/i18n/locale';

type Props = { params: Promise<{ locale: string; id: string }> };

export default async function Page({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(resolveLocale(locale));
  return <CustomerView id={id} />;
}
