import { setRequestLocale } from 'next-intl/server';
import { NewProduct } from '@/components/admin/NewProduct';
import { resolveLocale } from '@/i18n/locale';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale(resolveLocale((await params).locale));
  return <NewProduct />;
}
