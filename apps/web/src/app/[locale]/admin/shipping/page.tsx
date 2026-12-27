import { setRequestLocale } from 'next-intl/server';
import { ShippingManager } from '@/components/admin/ShippingManager';
import { resolveLocale } from '@/i18n/locale';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale(resolveLocale((await params).locale));
  return <ShippingManager />;
}
