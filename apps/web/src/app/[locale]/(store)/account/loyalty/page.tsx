import { setRequestLocale } from 'next-intl/server';
import { LoyaltyPanel } from '@/components/account/LoyaltyPanel';
import { resolveLocale } from '@/i18n/locale';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale(resolveLocale((await params).locale));
  return <LoyaltyPanel />;
}
