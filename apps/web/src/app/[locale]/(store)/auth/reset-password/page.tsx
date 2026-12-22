import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PasswordResetForm } from '@/components/auth/PasswordResetForm';
import { resolveLocale } from '@/i18n/locale';
import { firstValue, type SearchParams } from '@/lib/catalog';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<SearchParams> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = resolveLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: 'Auth' });
  // The address carries a one-time code: keep it out of the Referer sent to other sites.
  return { title: t('resetTitle'), robots: { index: false }, referrer: 'no-referrer' };
}

export default async function ResetPasswordPage({ params, searchParams }: Props) {
  setRequestLocale(resolveLocale((await params).locale));
  const tokenHash = firstValue((await searchParams).token_hash) ?? null;
  return <PasswordResetForm mode="reset" tokenHash={tokenHash} />;
}
