import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { AuthForm } from '@/components/auth/AuthForm';
import { resolveLocale } from '@/i18n/locale';
import { firstValue, type SearchParams } from '@/lib/catalog';
import { safeNextPath } from '@/lib/next-path';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<SearchParams> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = resolveLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: 'Auth' });
  return { title: t('register'), robots: { index: false } };
}

export default async function RegisterPage({ params, searchParams }: Props) {
  setRequestLocale(resolveLocale((await params).locale));
  return <AuthForm mode="register" next={safeNextPath(firstValue((await searchParams).next))} />;
}
