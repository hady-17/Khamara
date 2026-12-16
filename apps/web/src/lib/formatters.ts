import { CURRENCY_MINOR_UNITS, DEFAULT_CURRENCY, type Currency, type Locale } from '@abaya/shared';

/** Minor units to a price: 4500 → "$45", 4550 → "$45.50". Same digits in both languages. */
export function formatMoney(amount: number, currency: Currency = DEFAULT_CURRENCY): string {
  const major = amount / 10 ** CURRENCY_MINOR_UNITS[currency];
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: Number.isInteger(major) ? 0 : undefined,
  }).format(major);
}

/** Picks the right language out of a { nameEn, nameAr } record. */
export const localName = (item: { nameEn: string; nameAr: string }, locale: Locale) =>
  locale === 'ar' ? item.nameAr : item.nameEn;

/** "12 December 2026", with the month names used in Lebanon (كانون الأول). */
export const formatDate = (iso: string, locale: Locale) =>
  new Intl.DateTimeFormat(locale === 'ar' ? 'ar-LB-u-nu-latn' : 'en-GB', {
    dateStyle: 'long',
    timeZone: 'Asia/Beirut',
  }).format(new Date(iso));
