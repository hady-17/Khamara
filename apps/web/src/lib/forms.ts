export type ErrorKey =
  'required' | 'phone' | 'email' | 'password' | 'region' | 'price' | 'slug' | 'number' | 'discount';
export type FieldErrors = Record<string, ErrorKey>;

/** Trimmed text of one field. Passwords should be read untrimmed, with `raw`. */
export function fieldText(form: HTMLFormElement, name: string, raw = false): string {
  const value = new FormData(form).get(name);
  if (typeof value !== 'string') return '';
  return raw ? value : value.trim();
}

/** What to say when a field is filled in, but wrongly. */
const SPECIFIC: Record<string, ErrorKey> = {
  phone: 'phone',
  email: 'email',
  password: 'password',
  slug: 'slug',
  basePrice: 'price',
  priceOverride: 'price',
  sortOrder: 'number',
  fee: 'price',
  estDays: 'number',
  discountValue: 'discount',
  cartHoldMinutes: 'number',
  loyaltyPointsPerUsd: 'number',
  initialStock: 'number',
  adjustment: 'number',
  quantity: 'number',
};

/** Names the problem for each field that failed. Zod's own messages aren't translated. */
export function fieldErrors(
  issues: readonly { path: PropertyKey[] }[],
  form: HTMLFormElement,
): FieldErrors {
  const errors: FieldErrors = {};
  for (const { path } of issues) {
    const name = String(path.at(-1));
    // The delivery zone follows from the region, so a missing zone is a region problem.
    if (name === 'region' || name === 'shippingZoneId') errors.region = 'region';
    else if (name === 'regions') errors.regions = 'region';
    else if (!fieldText(form, name)) errors[name] = 'required';
    else errors[name] = SPECIFIC[name] ?? 'required';
  }
  return errors;
}

export function focusFirstError(form: HTMLFormElement, errors: FieldErrors) {
  const first = [...form.elements].find((el) => (el.getAttribute('name') ?? '') in errors);
  if (first instanceof HTMLElement) first.focus();
}

/** ٤٥٫٥ → 45.5, so prices can be typed on an Arabic keyboard. */
const latinDigits = (text: string) =>
  text.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace('٫', '.');

/** "45.50" → 4550 cents. NaN if it isn't a price, which the schemas then refuse. */
export function parsePrice(text: string): number {
  const value = latinDigits(text).replace(/^\$/, '').trim();
  return /^\d+(\.\d{1,2})?$/.test(value) ? Math.round(Number(value) * 100) : NaN;
}

/** "12" → 12. NaN if it isn't a whole number. */
export function parseCount(text: string): number {
  const value = latinDigits(text);
  return /^\d+$/.test(value) ? Number(value) : NaN;
}

/** 4550 → "45.50", for editing. */
export const priceText = (cents: number) =>
  cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);

/** "Navy Satin Abaya" → "navy-satin-abaya" */
export const toSlug = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
