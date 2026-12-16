import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { AccountShell } from '@/components/account/AccountShell';
import { resolveLocale } from '@/i18n/locale';

type Props = { children: React.ReactNode; params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Omit<Props, 'children'>): Promise<Metadata> {
  const locale = resolveLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: 'Account' });
  return { title: t('title'), robots: { index: false } };
}

export default async function AccountLayout({ children, params }: Props) {
  setRequestLocale(resolveLocale((await params).locale));
  return <AccountShell>{children}</AccountShell>;
}
