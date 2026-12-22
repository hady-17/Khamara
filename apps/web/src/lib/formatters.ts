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

const arabicOrEnglish = (locale: Locale) => (locale === 'ar' ? 'ar-LB-u-nu-latn' : 'en-GB');

/** "12 December 2026", with the month names used in Lebanon (كانون الأول). */
export const formatDate = (iso: string, locale: Locale) =>
  new Intl.DateTimeFormat(arabicOrEnglish(locale), {
    dateStyle: 'long',
    timeZone: 'Asia/Beirut',
  }).format(new Date(iso));

/** "12 Dec". Takes a timestamp, or a plain date like 2026-12-17. */
export const formatDay = (iso: string, locale: Locale) =>
  iso &&
  new Intl.DateTimeFormat(arabicOrEnglish(locale), {
    day: 'numeric',
    month: 'short',
    // A plain date has no time of day to convert.
    timeZone: iso.length === 10 ? 'UTC' : 'Asia/Beirut',
  }).format(new Date(iso));

/** "12 Dec 2026, 14:05", in Lebanon's time. */
export const formatDateTime = (iso: string, locale: Locale) =>
  new Intl.DateTimeFormat(arabicOrEnglish(locale), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Beirut',
  }).format(new Date(iso));
