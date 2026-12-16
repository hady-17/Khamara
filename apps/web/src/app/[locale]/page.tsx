import { use } from 'react';
import { useTranslations } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { resolveLocale } from '@/i18n/locale';
import { Link } from '@/i18n/navigation';

export default function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = resolveLocale(use(params).locale);
  setRequestLocale(locale);
  const t = useTranslations();
  const otherLocale = locale === 'ar' ? 'en' : 'ar';

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-8 text-center">
      <h1 className="text-4xl font-bold md:text-6xl">{t('Home.headline')}</h1>
      <Link href="/products" className="rounded-full bg-ink px-8 py-3 text-sand">
        {t('Home.cta')}
      </Link>
      <Link href="/" locale={otherLocale} className="text-gold underline underline-offset-4">
        {t('LocaleSwitcher.label')}
      </Link>
    </main>
  );
}
