import { DEFAULT_LOCALE, LOCALES, type Locale } from '@abaya/shared';
import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: DEFAULT_LOCALE,
});

export type { Locale };

export const rtlLocales: readonly Locale[] = ['ar'];
export const getDirection = (locale: Locale) => (rtlLocales.includes(locale) ? 'rtl' : 'ltr');
