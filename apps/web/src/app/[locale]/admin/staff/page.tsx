import { setRequestLocale } from 'next-intl/server';
import { StaffManager } from '@/components/admin/StaffManager';
import { resolveLocale } from '@/i18n/locale';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale(resolveLocale((await params).locale));
  return <StaffManager />;
}
