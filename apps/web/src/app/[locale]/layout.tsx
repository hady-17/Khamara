import type { Metadata } from 'next';
import { Amiri, Commissioner, IBM_Plex_Sans_Arabic, Ibarra_Real_Nova } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Suspense } from 'react';
import { NavProgress } from '@/components/layout/NavProgress';
import { resolveLocale } from '@/i18n/locale';
import { getDirection, routing } from '@/i18n/routing';
import '@/styles/globals.css';

/*
 * Two voices, each with a Latin and an Arabic face:
 *   display: Ibarra Real Nova + Amiri, both drawn from pen-written letters
 *   text:    Commissioner + IBM Plex Sans Arabic
 * The Latin faces come first and have no Arabic letters. Their generated fallbacks
 * do, and would be used for Arabic before the right face, so those are turned off.
 */
const commissioner = Commissioner({
  subsets: ['latin'],
  variable: '--font-commissioner',
  display: 'swap',
  adjustFontFallback: false,
});

const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic'],
  weight: ['400', '500', '700'],
  variable: '--font-plex-arabic',
  display: 'swap',
});

const ibarra = Ibarra_Real_Nova({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  variable: '--font-ibarra',
  display: 'swap',
  adjustFontFallback: false,
});

const amiri = Amiri({
  subsets: ['arabic'],
  weight: '400',
  variable: '--font-amiri',
  display: 'swap',
});

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Omit<Props, 'children'>): Promise<Metadata> {
  const locale = resolveLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: 'Metadata' });
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'),
    title: { default: t('title'), template: '%s | Khamara' },
    description: t('description'),
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const locale = resolveLocale((await params).locale);
  setRequestLocale(locale);

  return (
    <html
      lang={locale}
      dir={getDirection(locale)}
      className={`${commissioner.variable} ${plexArabic.variable} ${ibarra.variable} ${amiri.variable}`}
    >
      <body className="min-h-dvh font-sans antialiased">
        <NextIntlClientProvider>
          <Suspense>
            <NavProgress />
          </Suspense>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
