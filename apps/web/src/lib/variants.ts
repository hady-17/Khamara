import type { Locale } from '@abaya/shared';

/**
 * The API stores a variant's colour as an English word. This adds the Arabic
 * name and swatch. A colour missing from here still works: it shows its
 * English name and a neutral swatch.
 */
const COLORS: Record<string, { ar: string; hex: string }> = {
  Black: { ar: 'أسود', hex: '#17171a' },
  Navy: { ar: 'كحلي', hex: '#1c2436' },
  Emerald: { ar: 'زمردي', hex: '#0f4a35' },
  Olive: { ar: 'زيتي', hex: '#7f8040' },
  'Sky Blue': { ar: 'أزرق سماوي', hex: '#9cc3da' },
  Sand: { ar: 'رملي', hex: '#c2ab90' },
  Blush: { ar: 'وردي فاتح', hex: '#dba88f' },
  Burgundy: { ar: 'عنّابي', hex: '#4a1c2b' },
  Red: { ar: 'أحمر', hex: '#a3202b' },
  Yellow: { ar: 'أصفر', hex: '#e2b93b' },
};

export const COLOR_NAMES = Object.keys(COLORS);

export const colorLabel = (color: string, locale: Locale) =>
  locale === 'ar' ? (COLORS[color]?.ar ?? color) : color;

export const colorHex = (color: string) => COLORS[color]?.hex ?? '#b9aa98';

/** "One size" is the only size that's a word; the rest are numbers. */
export const sizeLabel = (size: string, locale: Locale) =>
  locale === 'ar' && size === 'One size' ? 'مقاس واحد' : size;

/** "NAVY-SATIN-ABAYA-NAVY-56": unique per product, colour and size. */
export const skuFor = (slug: string, color: string, size: string) =>
  [slug, color, size]
    .join('-')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(-64);
